// Gemini client: v1beta REST API, retry with exponential backoff, and automatic model fallback.
// If a model returns HTTP 404 (retired / not enabled for this key), the client lists the models the key
// can use (GET /v1beta/models) and switches to an active "flash" model that supports generateContent.
// Dependency-free (uses global fetch) so it runs in Deno Edge Functions and in Node (Vercel).

export const API_BASE = "https://generativelanguage.googleapis.com/v1beta";

/**
 * Preferred models, in order. The "-latest" aliases are maintained by Google and point at the current
 * Flash / Flash-Lite release, so they keep working when a pinned version is retired.
 * Override with the GEMINI_MODEL env var (e.g. GEMINI_MODEL=gemini-3-flash).
 */
export const PRIMARY_MODEL = "gemini-flash-latest";
export const FALLBACK_MODEL = "gemini-flash-lite-latest";

/** Default time budget for one generateJson call. Callers pass a budget that fits their platform's limit. */
const DEFAULT_BUDGET_MS = 55_000;
/** At most this many models in the queue (env + primary + fallback + discovered). */
const MAX_MODELS = 5;
/** Rounds over the model queue when every model is busy (429 / 503 / timeout): 5 tries, 4 waits between them. */
const MAX_ROUNDS = 5;

export interface GeminiPart {
  text?: string;
  inline_data?: { mime_type: string; data: string };
}

export class GeminiError extends Error {
  status?: number;
  /** Full response body of a failed HTTP call (never contains the API key). */
  body?: string;
  /** Server-suggested wait before retrying (429 RetryInfo / Retry-After), in ms. */
  retryAfterMs?: number;
  constructor(message: string, status?: number, extra: { body?: string; retryAfterMs?: number } = {}) {
    super(message);
    this.status = status;
    this.body = extra.body;
    this.retryAfterMs = extra.retryAfterMs;
  }
}

/**
 * How much of generationConfig to send. A model that answers HTTP 400 is retried one level down:
 * full (JSON mode + output cap + thinking off) → plain (JSON mode only) → minimal (temperature only;
 * the prompt still asks for JSON and parseJsonLoose handles fences).
 */
export type RequestProfile = "full" | "plain" | "minimal";
const PROFILES: RequestProfile[] = ["full", "plain", "minimal"];

export function generationConfig(profile: RequestProfile, temperature: number): Record<string, unknown> {
  if (profile === "minimal") return { temperature };
  if (profile === "plain") return { temperature, responseMimeType: "application/json" };
  return {
    temperature,
    responseMimeType: "application/json",
    maxOutputTokens: 32768,
    // Long JSON output + "thinking" can take minutes; this task doesn't need it.
    thinkingConfig: { thinkingBudget: 0 },
  };
}

/** Wait suggested by the server: Retry-After header, or google.rpc.RetryInfo.retryDelay ("37s") in the body. */
function suggestedWaitMs(res: Response, body: string): number | undefined {
  const header = Number(res.headers.get("retry-after"));
  if (Number.isFinite(header) && header > 0) return header * 1000;
  const m = body.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  return m ? Math.round(Number(m[1]) * 1000) : undefined;
}

/** Waits between rounds when every model is busy: 3s → 6s → 12s → 20s (raised to the server's hint, ±10% jitter). */
const ROUND_WAITS_MS = [3000, 6000, 12000, 20000];
export function backoffMs(round: number, retryAfterMs?: number): number {
  const base = Math.max(ROUND_WAITS_MS[Math.min(round, ROUND_WAITS_MS.length) - 1], Math.min(retryAfterMs ?? 0, 30_000));
  return Math.round(base * (0.95 + Math.random() * 0.1));
}

/** A 429 for a daily quota won't clear by waiting — move to another model (separate quota) instead. */
const isDailyQuota = (body = "") => /PerDay|per day|daily/i.test(body);
/** 400 caused by the key itself — no request change will fix it. */
const isKeyProblem = (body = "") => /API_KEY_INVALID|API key not valid|API key expired/i.test(body);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Read an env var in Node (process.env) or Deno (Deno.env) without depending on either runtime's types. */
function envVar(name: string): string | undefined {
  const g = globalThis as unknown as {
    process?: { env?: Record<string, string | undefined> };
    Deno?: { env?: { get(k: string): string | undefined } };
  };
  try {
    return g.process?.env?.[name] || g.Deno?.env?.get(name) || undefined;
  } catch {
    return undefined;
  }
}

/** Strip ```json fences / leading prose and parse. */
export function parseJsonLoose<T>(raw: string): T {
  let s = (raw || "").trim();
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
  const first = s.search(/[{[]/);
  const lastObj = s.lastIndexOf("}");
  const lastArr = s.lastIndexOf("]");
  const last = Math.max(lastObj, lastArr);
  if (first > 0 || (last >= 0 && last < s.length - 1)) s = s.slice(Math.max(0, first), last + 1);
  return JSON.parse(s) as T;
}

// ---------------------------------------------------------------------------
// Dynamic model discovery
// ---------------------------------------------------------------------------

interface ModelInfo {
  name: string; // "models/gemini-2.5-flash"
  supportedGenerationMethods?: string[];
}

let discoveredCache: { key: string; models: string[] } | null = null;

/** Rank flash models: stable before preview/experimental, newer version first, full Flash before Lite. */
function rankModel(id: string): number {
  let score = 0;
  const ver = id.match(/gemini-(\d+(?:\.\d+)?)/);
  if (ver) score += parseFloat(ver[1]) * 100;
  if (/-latest$/.test(id)) score += 50;
  if (/preview|exp/.test(id)) score -= 400;
  if (/lite/.test(id)) score -= 30;
  if (/-\d{3}$/.test(id)) score -= 5; // pinned revision (e.g. -001): slightly after the plain alias
  return score;
}

/**
 * GET /v1beta/models?key=... → ids of active Flash models that support generateContent, best first.
 * Excludes image / audio / TTS / live / embedding variants, which can't return JSON text.
 */
export async function listFlashModels(apiKey: string, log: (m: string) => void = () => {}): Promise<string[]> {
  if (discoveredCache?.key === apiKey) return discoveredCache.models;
  const ids: string[] = [];
  let pageToken = "";
  for (let page = 0; page < 5; page++) {
    const url = `${API_BASE}/models?pageSize=1000&key=${encodeURIComponent(apiKey)}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
    const res = await fetch(url);
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new GeminiError(`ListModels HTTP ${res.status}: ${body.slice(0, 200)}`, res.status);
    }
    const data = (await res.json()) as { models?: ModelInfo[]; nextPageToken?: string };
    for (const m of data.models ?? []) {
      const id = m.name.replace(/^models\//, "");
      if (!/flash/i.test(id)) continue;
      if (!m.supportedGenerationMethods?.includes("generateContent")) continue;
      if (/image|audio|tts|live|embedding|vision|thinking-exp|native/i.test(id)) continue;
      ids.push(id);
    }
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  const models = Array.from(new Set(ids)).sort((a, b) => rankModel(b) - rankModel(a));
  log(`[gemini] discovered flash models: ${models.join(", ") || "(none)"}`);
  discoveredCache = { key: apiKey, models };
  return models;
}

// ---------------------------------------------------------------------------
// generateContent
// ---------------------------------------------------------------------------

async function callModel(
  apiKey: string,
  model: string,
  systemInstruction: string,
  parts: GeminiPart[],
  temperature: number,
  timeoutMs: number,
  profile: RequestProfile,
): Promise<string> {
  const url = `${API_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(1000, timeoutMs));
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts }],
        generationConfig: generationConfig(profile, temperature),
      }),
    });
  } catch (err) {
    throw new GeminiError(`Gemini ${model} request failed: ${(err as Error).name === "AbortError" ? "timeout" : String(err)}`);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new GeminiError(`Gemini ${model} HTTP ${res.status}: ${body.slice(0, 300)}`, res.status, {
      body,
      retryAfterMs: suggestedWaitMs(res, body),
    });
  }
  const data = await res.json();
  const text: string =
    data?.candidates?.[0]?.content?.parts
      ?.filter((p: { thought?: boolean }) => !p.thought)
      .map((p: { text?: string }) => p.text ?? "")
      .join("") ?? "";
  if (!text.trim()) {
    const reason = data?.candidates?.[0]?.finishReason ?? data?.promptFeedback?.blockReason ?? "empty";
    throw new GeminiError(`Gemini ${model} returned no text (${reason})`);
  }
  return text;
}

/**
 * Generate JSON. Order of models: GEMINI_MODEL env (if set) → gemini-flash-latest → gemini-flash-lite-latest.
 * Models are tried in ROUNDS:
 * - 429 (per-minute) / 503 overloaded / other 5xx / timeout → switch to the NEXT model right away (each model has
 *   its own capacity and quota). When every model in a round was busy, wait (3s → 6s → 12s → 20s, or longer if the
 *   server asks via Retry-After / RetryInfo, capped at 30s) and start another round; after the first busy round the key's other
 *   active Flash models (ListModels) are added as extra fallbacks. Up to MAX_ROUNDS rounds, inside the time budget.
 * - Malformed JSON / failed validation → the same model once more, then the next model.
 * - 400 → the full response body is logged, then the same model is retried with a simpler request
 *   (see RequestProfile); when even the minimal request fails, the model is dropped. Invalid key → stop.
 * - 404 → model dropped, active Flash models discovered and queued. 401 / 403 / daily-quota 429 → model dropped.
 * Everything runs inside a time budget so the serverless function is never cut off mid-request.
 */
export async function generateJson<T>(opts: {
  apiKey: string;
  system: string;
  parts: GeminiPart[];
  temperature?: number;
  validate?: (value: T) => T;
  log?: (msg: string) => void;
  budgetMs?: number;
  /** For tests: replaces the real wait between rounds. */
  sleepFn?: (ms: number) => Promise<void>;
}): Promise<{ data: T; model: string }> {
  const { apiKey, system, parts, temperature = 0.7, validate, log = () => {} } = opts;
  if (!apiKey) throw new GeminiError("GEMINI_API_KEY is not configured");
  const deadline = Date.now() + (opts.budgetMs ?? DEFAULT_BUDGET_MS);
  const timeLeft = () => deadline - Date.now();
  const wait = opts.sleepFn ?? sleep;

  const queue: string[] = [];
  const enqueue = (m?: string) => {
    const id = m?.trim().replace(/^models\//, "");
    if (id && !queue.includes(id)) queue.push(id);
  };
  enqueue(envVar("GEMINI_MODEL"));
  enqueue(PRIMARY_MODEL);
  enqueue(FALLBACK_MODEL);

  let discovered = false;
  const discover = async (reason: string) => {
    if (discovered) return;
    discovered = true;
    try {
      const models = (await listFlashModels(apiKey, log)).filter((m) => !queue.includes(m));
      queue.push(...models.slice(0, MAX_MODELS - queue.length));
      if (models.length) log(`[gemini] ${reason} — added fallback models: ${models.slice(0, MAX_MODELS).join(", ")}`);
    } catch (ex) {
      log(`[gemini] model discovery failed: ${(ex as Error).message}`);
    }
  };

  let lastErr: unknown = null;
  const dropped = new Set<string>(); // models that can't succeed in this call (404, 401/403, daily quota, 400 on every profile)
  const profileOf = new Map<string, RequestProfile>(); // lowered after an HTTP 400

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    let busy = false; // some model was rate-limited / overloaded / timed out → another round may help
    let serverWaitMs = 0;

    for (let mi = 0; mi < queue.length; mi++) {
      const model = queue[mi];
      if (dropped.has(model)) continue;
      for (let attempt = 1; attempt <= 2; attempt++) {
        if (timeLeft() < 4000) throw lastErr instanceof Error ? lastErr : new GeminiError("Gemini time budget exhausted");
        const profile = profileOf.get(model) ?? "full";
        let raw: string;
        try {
          const started = Date.now();
          raw = await callModel(apiKey, model, system, parts, temperature, timeLeft() - 1000, profile);
          log(`[gemini] ${model} (${profile}) answered in ${Math.round((Date.now() - started) / 1000)}s`);
        } catch (err) {
          lastErr = err;
          const e = err as GeminiError;
          const status = e.status;
          log(`[gemini] ${model} (${profile}) round ${round} failed: ${e.message}`);
          if (status === 404) {
            dropped.add(model);
            await discover(`${model} not found`);
            break;
          }
          if (status === 400) {
            log(`[gemini] ${model} HTTP 400 full response: ${e.body ?? "(empty)"}`);
            if (isKeyProblem(e.body)) throw err; // no model or request change can fix a bad key
            const next = PROFILES[PROFILES.indexOf(profile) + 1];
            if (next) {
              profileOf.set(model, next);
              log(`[gemini] retrying ${model} with a simpler request (${next})`);
              attempt--; // a request-shape retry doesn't count as an attempt
              continue;
            }
            dropped.add(model);
            break;
          }
          if (status === 401 || status === 403) {
            dropped.add(model);
            break;
          }
          if (status === 429 && isDailyQuota(e.body)) {
            log(`[gemini] ${model} daily quota exhausted — dropping it for this request`);
            dropped.add(model);
            break;
          }
          // 429 per-minute, 503 overloaded, other 5xx, timeout, network: this model is busy → next model now
          busy = true;
          serverWaitMs = Math.max(serverWaitMs, e.retryAfterMs ?? 0);
          log(`[gemini] ${model} is busy — switching to the next model`);
          break;
        }
        try {
          const parsed = parseJsonLoose<T>(raw);
          const data = validate ? validate(parsed) : parsed;
          if (mi > 0 || round > 1 || attempt > 1 || profile !== "full") log(`[gemini] succeeded with ${model} (round ${round}, ${profile} request)`);
          return { data, model };
        } catch (err) {
          // malformed / incomplete JSON: same model once more, then the next one
          lastErr = err;
          log(`[gemini] ${model} returned unusable JSON (attempt ${attempt}): ${(err as Error).message}`);
        }
      }
    }

    const alive = queue.filter((m) => !dropped.has(m));
    if (!busy || !alive.length || round === MAX_ROUNDS) break;
    if (round === 1) await discover("every model was busy");
    const pause = backoffMs(round, serverWaitMs);
    if (pause > timeLeft() - 20_000) {
      log(`[gemini] all models busy and a ${Math.round(pause / 1000)}s wait doesn't fit the time left — giving up`);
      break;
    }
    log(`[gemini] all models busy — waiting ${Math.round(pause / 1000)}s before round ${round + 1}`);
    await wait(pause);
  }
  throw lastErr instanceof Error ? lastErr : new GeminiError("Gemini request failed");
}

/** Short, key-free reason for an AI failure, safe to show the user (e.g. "timeout", "HTTP 429"). */
export function failureDetail(err: unknown): string {
  const msg = String((err as Error)?.message ?? err).replace(/key=[^&\s"]+/g, "key=***");
  if (/timeout|time budget/i.test(msg)) return "timeout — Gemini took too long to answer";
  const http = msg.match(/HTTP (\d{3})/);
  if (http?.[1] === "429") return "Gemini HTTP 429 — request quota reached (free tier); try again in a minute";
  if (http?.[1] === "503") return "Gemini HTTP 503 — model overloaded; try again in a minute";
  if (http) return `Gemini HTTP ${http[1]}`;
  return msg.slice(0, 160);
}

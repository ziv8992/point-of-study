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
const MAX_MODELS_TRIED = 4;

export interface GeminiPart {
  text?: string;
  inline_data?: { mime_type: string; data: string };
}

export class GeminiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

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
  thinkingOff: boolean,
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
        generationConfig: {
          temperature,
          responseMimeType: "application/json",
          maxOutputTokens: 32768,
          // Long JSON output + "thinking" can take minutes; this task doesn't need it.
          ...(thinkingOff ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
    });
  } catch (err) {
    throw new GeminiError(`Gemini ${model} request failed: ${(err as Error).name === "AbortError" ? "timeout" : String(err)}`);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new GeminiError(`Gemini ${model} HTTP ${res.status}: ${body.slice(0, 300)}`, res.status);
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
 * - HTTP 404 on a model → list the key's models and add the best active Flash models to the queue.
 * - 429 / 5xx / timeouts / malformed JSON → up to 3 attempts per model with exponential backoff.
 * - 400 / 401 / 403 → move to the next model (retrying the same one won't help).
 * Everything runs inside a time budget so the serverless function is never cut off mid-request.
 * `validate` may throw to force a retry (e.g. malformed structure).
 */
export async function generateJson<T>(opts: {
  apiKey: string;
  system: string;
  parts: GeminiPart[];
  temperature?: number;
  validate?: (value: T) => T;
  log?: (msg: string) => void;
  budgetMs?: number;
}): Promise<{ data: T; model: string }> {
  const { apiKey, system, parts, temperature = 0.7, validate, log = () => {} } = opts;
  if (!apiKey) throw new GeminiError("GEMINI_API_KEY is not configured");
  const deadline = Date.now() + (opts.budgetMs ?? DEFAULT_BUDGET_MS);
  const timeLeft = () => deadline - Date.now();

  const queue: string[] = [];
  const enqueue = (m?: string) => {
    const id = m?.trim().replace(/^models\//, "");
    if (id && !queue.includes(id)) queue.push(id);
  };
  enqueue(envVar("GEMINI_MODEL"));
  enqueue(PRIMARY_MODEL);
  enqueue(FALLBACK_MODEL);

  let discovered = false;
  let lastErr: unknown = null;
  // models that rejected thinkingConfig (e.g. thinking can't be turned off) — call them without it
  const thinkingRequired = new Set<string>();

  for (let mi = 0; mi < queue.length && mi < MAX_MODELS_TRIED; mi++) {
    const model = queue[mi];
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (timeLeft() < 4000) {
        throw lastErr instanceof Error ? lastErr : new GeminiError("Gemini time budget exhausted");
      }
      try {
        const started = Date.now();
        const raw = await callModel(apiKey, model, system, parts, temperature, timeLeft() - 1000, !thinkingRequired.has(model));
        log(`[gemini] ${model} answered in ${Math.round((Date.now() - started) / 1000)}s`);
        const parsed = parseJsonLoose<T>(raw);
        const data = validate ? validate(parsed) : parsed;
        if (mi > 0 || attempt > 1) log(`[gemini] succeeded with ${model} (attempt ${attempt})`);
        return { data, model };
      } catch (err) {
        lastErr = err;
        const status = (err as GeminiError).status;
        log(`[gemini] ${model} attempt ${attempt} failed: ${(err as Error).message}`);
        if (status === 404) {
          // Model not found for this key → discover the active Flash models once and queue them.
          if (!discovered) {
            discovered = true;
            try {
              const models = (await listFlashModels(apiKey, log)).filter((m) => !queue.includes(m));
              // try the best discovered model right after the one that 404'd
              queue.splice(mi + 1, 0, ...models);
            } catch (e) {
              log(`[gemini] model discovery failed: ${(e as Error).message}`);
            }
          }
          break;
        }
        if (status === 400 && /thinking/i.test((err as Error).message) && !thinkingRequired.has(model)) {
          thinkingRequired.add(model);
          attempt--; // same model again, without thinkingConfig — doesn't count as a retry
          continue;
        }
        if (status === 400 || status === 401 || status === 403) break;
        if (attempt < 3) await sleep(Math.min(1000 * 2 ** (attempt - 1) + Math.random() * 300, Math.max(0, timeLeft() - 5000)));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new GeminiError("Gemini request failed");
}

/** Short, key-free reason for an AI failure, safe to show the user (e.g. "timeout", "HTTP 429"). */
export function failureDetail(err: unknown): string {
  const msg = String((err as Error)?.message ?? err).replace(/key=[^&\s"]+/g, "key=***");
  if (/timeout|time budget/i.test(msg)) return "timeout — Gemini took too long to answer";
  const http = msg.match(/HTTP (\d{3})/);
  if (http) return `Gemini HTTP ${http[1]}`;
  return msg.slice(0, 160);
}

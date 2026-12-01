// Gemini client with retry (exponential backoff, x3) + automatic model fallback.
// Dependency-free (uses global fetch) so it runs in Deno Edge Functions and in Node.

export const PRIMARY_MODEL = "gemini-2.5-flash";
export const FALLBACK_MODEL = "gemini-2.5-flash-lite";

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

async function callModel(
  apiKey: string,
  model: string,
  systemInstruction: string,
  parts: GeminiPart[],
  temperature: number,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature,
        responseMimeType: "application/json",
        maxOutputTokens: 32768,
      },
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new GeminiError(`Gemini ${model} HTTP ${res.status}: ${body.slice(0, 300)}`, res.status);
  }
  const data = await res.json();
  const text: string =
    data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  if (!text.trim()) {
    const reason = data?.candidates?.[0]?.finishReason ?? data?.promptFeedback?.blockReason ?? "empty";
    throw new GeminiError(`Gemini ${model} returned no text (${reason})`);
  }
  return text;
}

/**
 * Generate JSON with up to 3 attempts per model (backoff 1s, 2s, 4s),
 * falling back from gemini-2.5-flash to gemini-2.5-flash-lite.
 * `validate` may throw to force a retry (e.g. malformed structure).
 */
export async function generateJson<T>(opts: {
  apiKey: string;
  system: string;
  parts: GeminiPart[];
  temperature?: number;
  validate?: (value: T) => T;
  log?: (msg: string) => void;
}): Promise<{ data: T; model: string }> {
  const { apiKey, system, parts, temperature = 0.7, validate, log = () => {} } = opts;
  if (!apiKey) throw new GeminiError("GEMINI_API_KEY is not configured");
  let lastErr: unknown = null;
  for (const model of [PRIMARY_MODEL, FALLBACK_MODEL]) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const raw = await callModel(apiKey, model, system, parts, temperature);
        const parsed = parseJsonLoose<T>(raw);
        const data = validate ? validate(parsed) : parsed;
        return { data, model };
      } catch (err) {
        lastErr = err;
        const status = (err as GeminiError).status;
        log(`[gemini] ${model} attempt ${attempt} failed: ${(err as Error).message}`);
        // Bad request / auth problems won't be fixed by retrying the same model.
        if (status === 400 || status === 401 || status === 403) break;
        if (attempt < 3) await sleep(1000 * 2 ** (attempt - 1) + Math.random() * 300);
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new GeminiError("Gemini request failed");
}

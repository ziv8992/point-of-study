import { test } from "node:test";
import assert from "node:assert/strict";
import { backoffMs, generateJson, generationConfig } from "@shared/gemini";

type Reply = { status: number; body: unknown; headers?: Record<string, string> };

/** Mock fetch: replies are taken per model, in order; records every request. */
function mockFetch(script: Record<string, Reply[]>) {
  const calls: { model: string; config: Record<string, unknown> }[] = [];
  globalThis.fetch = (async (url: string, init?: { body?: string }) => {
    const model = decodeURIComponent(String(url).match(/models\/([^:]+):/)![1]);
    calls.push({ model, config: JSON.parse(init!.body!).generationConfig });
    const r = script[model]?.shift() ?? { status: 500, body: { error: "unscripted" } };
    return new Response(typeof r.body === "string" ? r.body : JSON.stringify(r.body), { status: r.status, headers: r.headers });
  }) as typeof fetch;
  return calls;
}
const ok = { status: 200, body: { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] } };
const err = (status: number, message: string, extra: object = {}) => ({ status, body: { error: { code: status, message, ...extra } } });

test("503 on the primary → switches to Lite at once (no wait); Lite's 400 → retried with a simpler request", async () => {
  const calls = mockFetch({
    "gemini-flash-latest": [err(503, "The model is overloaded")],
    "gemini-flash-lite-latest": [err(400, "Invalid JSON payload received. Unknown name \"thinkingConfig\""), ok],
  });
  const waits: number[] = [];
  const logs: string[] = [];
  const r = await generateJson<{ ok: boolean }>({
    apiKey: "test", system: "s", parts: [{ text: "x" }], budgetMs: 280_000,
    log: (m) => logs.push(m), sleepFn: async (ms) => void waits.push(ms),
  });
  assert.deepEqual(r, { data: { ok: true }, model: "gemini-flash-lite-latest" });
  assert.equal(waits.length, 0);
  const lite = calls.filter((c) => c.model === "gemini-flash-lite-latest");
  assert.ok("thinkingConfig" in lite[0].config);
  assert.ok(!("thinkingConfig" in lite[1].config) && !("maxOutputTokens" in lite[1].config));
  assert.ok(logs.some((l) => l.includes("HTTP 400 full response") && l.includes("Unknown name")), "full 400 body is logged");
});

test("every model busy → waits ~3s, then ~6s, and keeps trying until one answers", async () => {
  mockFetch({
    "gemini-flash-latest": [err(503, "overloaded"), err(429, "Resource exhausted"), ok],
    "gemini-flash-lite-latest": [err(503, "overloaded"), err(503, "overloaded")],
  });
  // model discovery after round 1 finds nothing extra
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) =>
    String(url).includes("/models?") ? new Response(JSON.stringify({ models: [] }), { status: 200 }) : realFetch(url, init)) as typeof fetch;
  const waits: number[] = [];
  const r = await generateJson({ apiKey: "t", system: "s", parts: [{ text: "x" }], budgetMs: 280_000, log: () => {}, sleepFn: async (ms) => void waits.push(ms) });
  assert.equal(r.model, "gemini-flash-latest");
  assert.equal(waits.length, 2);
  assert.ok(waits[0] >= 2800 && waits[0] <= 3200 && waits[1] >= 5600 && waits[1] <= 6400, `waits were ${waits}`);
});

test("server retryDelay is respected when longer than the backoff", async () => {
  mockFetch({
    "gemini-flash-latest": [
      err(429, "Quota exceeded", { details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "21s" }] }),
      ok,
    ],
    "gemini-flash-lite-latest": [err(503, "overloaded")],
  });
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) =>
    String(url).includes("/models?") ? new Response(JSON.stringify({ models: [] }), { status: 200 }) : realFetch(url, init)) as typeof fetch;
  const waits: number[] = [];
  await generateJson({ apiKey: "t", system: "s", parts: [{ text: "x" }], budgetMs: 280_000, log: () => {}, sleepFn: async (ms) => void waits.push(ms) });
  assert.ok(waits[0] >= 19_000, `wait was ${waits[0]}`);
});

test("daily-quota 429 skips straight to the next model", async () => {
  const calls = mockFetch({
    "gemini-flash-latest": [err(429, "Quota exceeded for metric generate_content_free_tier_requests, quotaId: GenerateRequestsPerDayPerProjectPerModel-FreeTier")],
    "gemini-flash-lite-latest": [ok],
  });
  const waits: number[] = [];
  const r = await generateJson({ apiKey: "t", system: "s", parts: [{ text: "x" }], log: () => {}, sleepFn: async (ms) => void waits.push(ms) });
  assert.equal(r.model, "gemini-flash-lite-latest");
  assert.equal(waits.length, 0);
  assert.equal(calls.length, 2);
});

test("invalid API key (400) stops without trying other models", async () => {
  const calls = mockFetch({ "gemini-flash-latest": [err(400, "API key not valid. Please pass a valid API key.", { status: "INVALID_ARGUMENT" })] });
  await assert.rejects(generateJson({ apiKey: "t", system: "s", parts: [{ text: "x" }], log: () => {} }));
  assert.equal(calls.length, 1);
});

test("backoff and request profiles", () => {
  for (let i = 0; i < 20; i++) {
    const w = [1, 2, 3, 4].map((r) => backoffMs(r));
    [3000, 6000, 12000, 20000].forEach((base, k) => assert.ok(w[k] >= base * 0.94 && w[k] <= base * 1.06, `round ${k + 1}: ${w[k]}`));
  }
  assert.ok(backoffMs(1, 21_000) >= 19_000, "server hint wins when longer");
  assert.ok(backoffMs(1, 120_000) <= 33_000, "server hint is capped");
  assert.deepEqual(generationConfig("minimal", 0.5), { temperature: 0.5 });
});

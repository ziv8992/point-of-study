"use client";
// Calls the AI backend: Supabase Edge Functions when configured, otherwise the local Next.js API fallback.

import { getSupabase, isSupabaseConfigured } from "./supabase";
import type { GeneratedCourse, GeneratedRemediation, ProcessArticleRequest, RemediateRequest } from "./types";

export class AiError extends Error {
  /** Short technical reason from the server (e.g. "timeout"), shown in small print. */
  detail?: string;
  constructor(message: string, detail?: string) {
    super(message);
    this.detail = detail;
  }
}

async function invoke<T>(fn: "process-article" | "remediate-chapter", body: object): Promise<T> {
  if (isSupabaseConfigured) {
    const { data, error } = await getSupabase().functions.invoke(fn, { body: body as Record<string, unknown> });
    if (error) {
      let msg = "ה-AI לא זמין כרגע. נסו שוב בעוד רגע.";
      let detail: string | undefined;
      try {
        // FunctionsHttpError carries the Response in `context`
        const ctx = (error as { context?: Response }).context;
        const j = ctx ? await ctx.json() : null;
        if (j?.message_he) msg = j.message_he;
        if (j?.detail) detail = String(j.detail);
      } catch {
        /* ignore */
      }
      throw new AiError(msg, detail);
    }
    return data as T;
  }
  const res = await fetch(`/api/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = j?.detail ?? (res.status === 504 ? "timeout — the server stopped waiting" : `HTTP ${res.status}`);
    throw new AiError(j?.message_he ?? "ה-AI לא זמין כרגע. נסו שוב בעוד רגע.", detail);
  }
  return j as T;
}

/** Client-side safety net on top of the server's Gemini retries: retry network/5xx failures with backoff. */
async function withRetry<T>(fn: () => Promise<T>, attempts = 2): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 1500 * 2 ** i));
    }
  }
  throw last;
}

// No client retry here: the server already retries Gemini for minutes, and a second full run would
// just double the wait. The error card has a "נסה שוב" button.
export const processArticleAI = (req: ProcessArticleRequest) => invoke<GeneratedCourse>("process-article", req);

export const remediateAI = (req: RemediateRequest) =>
  withRetry(() => invoke<GeneratedRemediation>("remediate-chapter", req));

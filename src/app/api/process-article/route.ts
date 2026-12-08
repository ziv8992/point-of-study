// Vercel: a full course is a long Gemini answer, so allow up to 300s (the Gemini budget below stays under it).
export const maxDuration = 300;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Local-development fallback for the "process-article" Edge Function.
// Used ONLY when Supabase env vars are not set. Reads GEMINI_API_KEY from .env.local.
import { NextResponse } from "next/server";
import { failureDetail } from "@shared/gemini";
import { processArticle, processChapter, processOutline } from "@shared/pipeline";
import type { ProcessArticleRequest } from "@shared/types";

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY ?? "";
  if (!apiKey) {
    return NextResponse.json(
      { error: "missing_key", message_he: "לא הוגדר GEMINI_API_KEY. אפשר בינתיים לנסות את המאמר לדוגמה." },
      { status: 500 },
    );
  }
  let body: ProcessArticleRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_json", message_he: "הבקשה לא תקינה." }, { status: 400 });
  }
  try {
    const opts = { budgetMs: 280_000 };
    const started = Date.now();
    const result =
      body.mode === "outline"
        ? await processOutline(body, apiKey, console.log, opts)
        : body.mode === "chapter"
          ? await processChapter(body, apiKey, console.log, opts)
          : await processArticle(body, apiKey, console.log, opts);
    console.log(`[process-article] mode=${body.mode ?? "full"}${body.mode === "chapter" ? ` chapter=${body.chapter_index}` : ""} model=${result.model} ${Math.round((Date.now() - started) / 1000)}s`);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[process-article] failed", err);
    return NextResponse.json(
      { error: "ai_failed", message_he: "ה-AI לא הצליח לעבד את המאמר כרגע. נסו שוב בעוד רגע.", detail: failureDetail(err) },
      { status: 502 },
    );
  }
}

// Vercel: allow up to 60s for the Gemini call (default would cut the request off).
export const maxDuration = 60;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Local-development fallback for the "process-article" Edge Function.
// Used ONLY when Supabase env vars are not set. Reads GEMINI_API_KEY from .env.local.
import { NextResponse } from "next/server";
import { processArticle } from "@shared/pipeline";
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
    return NextResponse.json(await processArticle(body, apiKey, console.log));
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "ai_failed", message_he: "ה-AI לא הצליח לעבד את המאמר כרגע. נסו שוב בעוד רגע." },
      { status: 502 },
    );
  }
}

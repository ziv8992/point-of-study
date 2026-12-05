// Vercel: a full course is a long Gemini answer, so allow up to 300s (the Gemini budget below stays under it).
export const maxDuration = 300;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Local-development fallback for the "remediate-chapter" Edge Function.
import { NextResponse } from "next/server";
import { failureDetail } from "@shared/gemini";
import { remediate } from "@shared/pipeline";
import type { RemediateRequest } from "@shared/types";

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY ?? "";
  if (!apiKey) return NextResponse.json({ error: "missing_key", message_he: "לא הוגדר GEMINI_API_KEY." }, { status: 500 });
  try {
    const body = (await req.json()) as RemediateRequest;
    return NextResponse.json(await remediate(body, apiKey, console.log, { budgetMs: 280_000 }));
  } catch (err) {
    console.error("[remediate-chapter] failed", err);
    return NextResponse.json({ error: "ai_failed", message_he: "לא הצלחנו לייצר חיזוק כרגע. נסו שוב.", detail: failureDetail(err) }, { status: 502 });
  }
}

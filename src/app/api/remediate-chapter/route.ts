// Vercel: allow up to 60s for the Gemini call (default would cut the request off).
export const maxDuration = 60;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Local-development fallback for the "remediate-chapter" Edge Function.
import { NextResponse } from "next/server";
import { remediate } from "@shared/pipeline";
import type { RemediateRequest } from "@shared/types";

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY ?? "";
  if (!apiKey) return NextResponse.json({ error: "missing_key", message_he: "לא הוגדר GEMINI_API_KEY." }, { status: 500 });
  try {
    const body = (await req.json()) as RemediateRequest;
    return NextResponse.json(await remediate(body, apiKey, console.log));
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "ai_failed", message_he: "לא הצלחנו לייצר חיזוק כרגע. נסו שוב." }, { status: 502 });
  }
}

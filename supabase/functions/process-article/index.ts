// Supabase Edge Function: process-article
// POST { title, original_filename, source_language?, pages_text: [{page, text}], pdf_base64? }
// -> GeneratedCourse JSON (5 chapters, vlogs, quizzes, glossary) with verified verbatim quotes.
// Gemini key: `supabase secrets set GEMINI_API_KEY=...`

import { processArticle } from "../_shared/pipeline.ts";
import { failureDetail } from "../_shared/gemini.ts";
import { corsHeaders, json } from "../_shared/http.ts";
import { requireUser } from "../_shared/auth.ts";
import type { ProcessArticleRequest } from "../_shared/types.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const user = await requireUser(req);
  if (!user) return json({ error: "unauthorized", message_he: "צריך להתחבר כדי לעבד מאמר." }, 401);

  let body: ProcessArticleRequest;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_json", message_he: "הבקשה לא תקינה." }, 400);
  }
  const hasText = Array.isArray(body.pages_text) && body.pages_text.some((p) => (p.text ?? "").trim().length > 40);
  if (!hasText && !body.pdf_base64) {
    return json({ error: "empty_article", message_he: "לא הצלחנו לקרוא טקסט מהקובץ." }, 400);
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY") ?? "";
  if (!apiKey) return json({ error: "missing_key", message_he: "מפתח ה-AI לא הוגדר בשרת (GEMINI_API_KEY)." }, 500);

  try {
    const course = await processArticle(body, apiKey, (m) => console.log(m), { budgetMs: 140_000 });
    console.log(`[process-article] user=${user.id} model=${course.model} chapters=${course.chapters.length}`);
    return json(course);
  } catch (err) {
    console.error("[process-article] failed", err);
    return json(
      { error: "ai_failed", message_he: "ה-AI לא הצליח לעבד את המאמר כרגע. נסו שוב בעוד רגע.", detail: failureDetail(err) },
      502,
    );
  }
});

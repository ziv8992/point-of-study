// Supabase Edge Function: remediate-chapter
// POST RemediateRequest -> { card, vlog, question } (adaptive "חיזוק" content, quote verified).

import { remediate } from "../_shared/pipeline.ts";
import { failureDetail } from "../_shared/gemini.ts";
import { corsHeaders, json } from "../_shared/http.ts";
import { requireUser } from "../_shared/auth.ts";
import type { RemediateRequest } from "../_shared/types.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const user = await requireUser(req);
  if (!user) return json({ error: "unauthorized", message_he: "צריך להתחבר." }, 401);

  let body: RemediateRequest;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_json", message_he: "הבקשה לא תקינה." }, 400);
  }
  if (!body?.chapter?.title_he) return json({ error: "missing_chapter", message_he: "חסרים פרטי פרק." }, 400);

  const apiKey = Deno.env.get("GEMINI_API_KEY") ?? "";
  if (!apiKey) return json({ error: "missing_key", message_he: "מפתח ה-AI לא הוגדר בשרת." }, 500);

  try {
    const result = await remediate(
      { ...body, concept_chips: body.concept_chips ?? [], wrong_answers: body.wrong_answers ?? [], used_characters: body.used_characters ?? [], pages_text: body.pages_text ?? [] },
      apiKey,
      (m) => console.log(m),
      { budgetMs: 140_000 }, // Supabase free-plan wall clock is 150s
    );
    return json(result);
  } catch (err) {
    console.error("[remediate-chapter] failed", err);
    return json({ error: "ai_failed", message_he: "לא הצלחנו לייצר חיזוק כרגע. נסו שוב.", detail: failureDetail(err) }, 502);
  }
});

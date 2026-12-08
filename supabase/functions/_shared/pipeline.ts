// The AI pipeline: article -> 5-chapter Hebrew vlog course, and adaptive remediation.
// Shared by the Supabase Edge Functions and the local Next.js API fallback.

import { generateJson, type GeminiPart } from "./gemini.ts";
import { normalizeText, parsePageRange, verifyVlogQuotes } from "./quoteVerify.ts";
import {
  CHAPTER_TYPES,
  CHARACTER_IDS,
  SCENE_TYPES,
  type ChapterContent,
  type CharacterId,
  type CourseOutline,
  type GeneratedChapter,
  type GeneratedCourse,
  type GeneratedQuestion,
  type GeneratedRemediation,
  type GeneratedVlog,
  type OutlineChapter,
  type PageText,
  type ProcessArticleRequest,
  type RemediateRequest,
  type SceneType,
} from "./types.ts";

const CHAPTER_TITLES: Record<string, string> = {
  phenomenon: "התופעה",
  theory: "התיאוריה",
  method: "תהליך המחקר",
  findings: "הממצאים",
  implications: "ההשלכות",
};

export const PERSONAS_PROMPT = `
DEMOGRAPHIC PERSONAS (fixed; the speaker is ALWAYS one of these, speaking in first person):
- "noa"  = נועה (@noa.studies), 24, female. Sharp & relatable. MUST use Hebrew FEMININE grammar for herself ("הייתי בטוחה", "אני חושבת", "הלכתי", "שאלתי את עצמי", "קניתי").
- "maya" = מאיה (@maya.campus), 22, female. Energetic & funny. MUST use FEMININE grammar ("אני רצה", "הייתי מבולבלת", "אני אומרת לכם").
- "itay" = איתי (@itay.notes), 26, male. Analytical & witty. MUST use MASCULINE grammar ("הייתי בטוח", "אני חושב", "אני אומר לכם").
- "omer" = עומר (@omer.bgu), 27, male. Grounded & practical. MUST use MASCULINE grammar ("עבדתי במשמרת", "אני רואה", "הייתי עייף").
Never mix genders. Never mention other personas inside a vlog (only the speaker appears).`;

/** The script is read aloud by a Hebrew TTS voice — these rules make it sound like a person talking. */
export const WRITE_FOR_THE_EAR = `WRITE FOR THE EAR (every script is read aloud by a Hebrew text-to-speech voice):
- One idea per sentence, at most 12 words. Prefer two short sentences over one long one.
- Spoken, conversational Israeli Hebrew: contractions of thought, everyday words, discourse markers where natural ("רגע,", "תקשיבו,", "בקיצור,", "ואז", "אז מה קרה?"). Use commas where a person would breathe.
- Write numbers as Hebrew words with correct gender ("עשרים וחמישה אחוז", "שלוש פעמים", "שלושים שקל"), never digits, %, ₪ or ×.
- No abbreviations or acronyms (write "האומות המאוחדות", not "האו״ם"), no emoji, no hashtags, no quotation marks, no slashes, no parentheses except the single key-term parenthesis.
- No English words in the script except that one key-term parenthesis. Names of researchers in Hebrew letters (טברסקי וכהנמן).
- Rhythm: open with a hook sentence, vary sentence length a little, end with a short punchy line.`;

const COURSE_SYSTEM = `You are the content engine of "Point of Study" (slogan "POV: הבנת את המאמר"), a website that turns academic articles into a TikTok/Reels-style HEBREW study-vlog feed for Israeli university students aged 20-30.

Return ONLY valid JSON (no markdown) with this exact shape:
{
  "title": string,                       // article title (original language)
  "chapters": [                          // EXACTLY 5, in this order
    {
      "chapter_index": 1..5,
      "chapter_type": "phenomenon" | "theory" | "method" | "findings" | "implications",
      "title_he": string,                // e.g. "התופעה: למה אנחנו טועים בהערכות"
      "summary_he": string,              // 2-3 sentences, plain Hebrew
      "page_range": string,              // source pages, e.g. "3-5"
      "cheat_sheet": string[],           // 4-6 short exam bullet points in Hebrew ("שליף")
      "vlogs": [                         // 2-3 vlogs
        {
          "character_id": "noa" | "maya" | "itay" | "omer",
          "pov_title": string,           // starts with "POV: " e.g. "POV: המוכר בשוק אמר 30 שקל"
          "key_term_he": string,         // the ONE principle this vlog teaches, in Hebrew
          "key_term_en": string,         // the same term in English
          "quote_en": string,            // ONE sentence copied VERBATIM, character-for-character, from the article text (in the article's original language)
          "quote_page": number,          // page number where that sentence appears (use the [[PAGE n]] markers)
          "scenes": [ { "sentence_he": string, "scene_type": "face"|"cafe"|"street"|"kitchen"|"campus"|"bus" } ],  // THE SCRIPT: 6-9 sentences in order (~30-60 seconds spoken), one scene per sentence
          "hashtags": string[]           // 3-5, Hebrew and English, each starting with #
        }
      ],
      "quiz": [                          // 3-4 multiple-choice questions
        { "question_he": string, "options_he": [4 strings], "correct_index": 0..3, "explanation_he": string, "concept_tag": string }
      ]
    }
  ],
  "glossary": [ { "term_he": string, "term_en": string, "definition_he": string /* ONE sentence */, "chapter_index": 1..5 } ]   // 8-14 terms
}

CHAPTER STRUCTURE:
1 phenomenon = התופעה: מה הבעיה או השאלה המחקרית
2 theory = התיאוריה: הרקע התיאורטי והמושגים המרכזיים
3 method = תהליך המחקר: איך בדקו (משתתפים, ניסוי, כלי מדידה)
4 findings = הממצאים: מה גילו בפועל
5 implications = ההשלכות: מה זה אומר בעולם האמיתי
${PERSONAS_PROMPT}

VLOG RULES:
- Distribute vlogs across ALL FOUR personas over the course (each persona appears at least twice). Never the same persona twice in a row.
- Each vlog is a first-person everyday Israeli student story (בשוק, בבית קפה, באוטובוס, בדירת סטודנטים, במשמרת בעבודה, בקמפוס) that illustrates ONE clear principle from the chapter, with natural humor and ZERO academic jargon. Natural spoken Israeli Hebrew — NOT a robotic translation. Follow the WRITE FOR THE EAR rules below.
- The first time the key term is mentioned in the script, write it as: Hebrew term followed by the English term in parentheses, e.g. "הטיית עיגון (Anchoring Bias)". No other English in the script.
- The script exists ONLY as scenes[] (do not repeat it in another field). Pick scene_type to match where the sentence happens; use "face" for direct talk to camera. Vary scene types.
- Never invent statistics, numbers, participants or conclusions that are not in the article. If you mention a finding, it must be in the text.
- quote_en MUST be an exact sentence from the provided article text. Do not paraphrase, translate, fix, or shorten it. Prefer sentences that state the principle.

${WRITE_FOR_THE_EAR}

QUIZ RULES: questions test understanding (not trivia), plausible distractors, explanation_he explains WHY the correct answer is right in 1-2 sentences. concept_tag = short Hebrew concept name.
All Hebrew text must be grammatical, friendly and student-oriented.`;

function articleParts(req: ProcessArticleRequest): GeminiPart[] {
  const MAX_CHARS = 180_000;
  const parts: GeminiPart[] = [];
  const hasText = req.pages_text?.some((p) => p.text.trim().length > 40);
  if (hasText) {
    let body = "";
    for (const p of req.pages_text) {
      const chunk = `\n[[PAGE ${p.page}]]\n${p.text}\n`;
      if (body.length + chunk.length > MAX_CHARS) break;
      body += chunk;
    }
    parts.push({ text: `ARTICLE TEXT (page markers in [[PAGE n]]):\n${body}` });
  }
  if (req.pdf_base64) {
    parts.push({ inline_data: { mime_type: "application/pdf", data: req.pdf_base64 } });
  }
  parts.push({
    text: `Article file name: "${req.original_filename}". Suggested title: "${req.title}".
Build the full 5-chapter course JSON now.${
      !hasText && req.pdf_base64
        ? ` The PDF has no usable text layer: read it visually. ALSO add a top-level "pages_text": [{"page": number, "text": string}] with the exact text of every page (original language) so quotes can be verified.`
        : ""
    }`,
  });
  return parts;
}

// ---------- sanitizers (make the website robust to imperfect model output) ----------

const asStr = (v: unknown, fallback = ""): string => (typeof v === "string" ? v.trim() : fallback);
const asArr = <T = unknown>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

function splitHebrewSentences(script: string): string[] {
  return script
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Max words per subtitle sentence; longer ones are split at a comma so each scene is one short spoken line. */
const MAX_SCENE_WORDS = 16;

/** Split over-long scene sentences at the comma nearest the middle (same scene_type for both halves). */
export function splitLongScenes(scenes: { sentence_he: string; scene_type: SceneType }[]) {
  const out: { sentence_he: string; scene_type: SceneType }[] = [];
  for (const sc of scenes) {
    const words = sc.sentence_he.split(/\s+/);
    if (words.length <= MAX_SCENE_WORDS) {
      out.push(sc);
      continue;
    }
    const commas = words.map((w, i) => (/,$/.test(w) && i >= 3 && i <= words.length - 4 ? i : -1)).filter((i) => i >= 0);
    if (!commas.length) {
      out.push(sc);
      continue;
    }
    const mid = words.length / 2;
    const at = commas.reduce((best, i) => (Math.abs(i - mid) < Math.abs(best - mid) ? i : best), commas[0]);
    const first = words.slice(0, at + 1).join(" ").replace(/,$/, ".");
    const second = words.slice(at + 1).join(" ");
    out.push(...splitLongScenes([{ sentence_he: first, scene_type: sc.scene_type }, { sentence_he: second, scene_type: sc.scene_type }]));
  }
  return out;
}

function cleanVlog(raw: Record<string, unknown>, fallbackChar: CharacterId, fallbackPage: number): GeneratedVlog {
  const character_id = (CHARACTER_IDS as string[]).includes(asStr(raw.character_id))
    ? (raw.character_id as CharacterId)
    : fallbackChar;
  let scenes = asArr<Record<string, unknown>>(raw.scenes)
    .map((s) => ({
      sentence_he: asStr(s.sentence_he),
      scene_type: ((SCENE_TYPES as string[]).includes(asStr(s.scene_type)) ? s.scene_type : "face") as SceneType,
    }))
    .filter((s) => s.sentence_he);
  let script_he = asStr(raw.script_he);
  if (!scenes.length && script_he) {
    const cycle: SceneType[] = ["face", "cafe", "street", "face", "campus", "kitchen", "bus"];
    scenes = splitHebrewSentences(script_he).map((s, i) => ({ sentence_he: s, scene_type: cycle[i % cycle.length] }));
  }
  scenes = splitLongScenes(scenes);
  script_he = scenes.map((s) => s.sentence_he).join(" ");
  let pov = asStr(raw.pov_title, "POV: הבנתי משהו חדש");
  if (!/^POV/i.test(pov)) pov = `POV: ${pov}`;
  return {
    character_id,
    pov_title: pov,
    script_he,
    key_term_he: asStr(raw.key_term_he),
    key_term_en: asStr(raw.key_term_en),
    quote_en: normalizeText(asStr(raw.quote_en)),
    quote_page: Number(raw.quote_page) || fallbackPage,
    scenes,
    hashtags: asArr<string>(raw.hashtags)
      .map((h) => asStr(h))
      .filter(Boolean)
      .map((h) => (h.startsWith("#") ? h : `#${h.replace(/\s+/g, "_")}`))
      .slice(0, 6),
  };
}

function cleanQuestion(raw: Record<string, unknown>): GeneratedQuestion | null {
  const options = asArr<string>(raw.options_he).map((o) => asStr(o)).filter(Boolean);
  if (options.length < 2 || !asStr(raw.question_he)) return null;
  while (options.length < 4) options.push("אף תשובה אינה נכונה");
  const ci = Number(raw.correct_index);
  return {
    question_he: asStr(raw.question_he),
    options_he: options.slice(0, 4),
    correct_index: Number.isInteger(ci) && ci >= 0 && ci <= 3 ? ci : 0,
    explanation_he: asStr(raw.explanation_he),
    concept_tag: asStr(raw.concept_tag, "מושג מרכזי"),
  };
}

function rebalanceCharacters(chapters: GeneratedChapter[]) {
  // Avoid the same persona twice in a row across the feed.
  let prev: CharacterId | null = null;
  for (const ch of chapters) {
    for (const v of ch.vlogs) {
      if (v.character_id === prev) {
        // keep gender the same when swapping so the grammar stays correct
        const female: boolean = v.character_id === "noa" || v.character_id === "maya";
        v.character_id = female ? (v.character_id === "noa" ? "maya" : "noa") : v.character_id === "itay" ? "omer" : "itay";
      }
      prev = v.character_id;
    }
  }
}

function validateCourse(raw: Record<string, unknown>, pages: PageText[]): GeneratedCourse {
  const rawChapters = asArr<Record<string, unknown>>(raw.chapters);
  if (rawChapters.length < 5) throw new Error(`Expected 5 chapters, got ${rawChapters.length}`);
  const firstPage = pages[0]?.page ?? 1;
  let charRot = 0;
  const chapters: GeneratedChapter[] = rawChapters.slice(0, 5).map((c, i) => {
    const type = CHAPTER_TYPES[i];
    const vlogs = asArr<Record<string, unknown>>(c.vlogs)
      .slice(0, 3)
      .map((v) => cleanVlog(v, CHARACTER_IDS[charRot++ % 4], firstPage))
      .filter((v) => v.scenes.length > 0);
    if (!vlogs.length) throw new Error(`Chapter ${i + 1} has no vlogs`);
    const quiz = asArr<Record<string, unknown>>(c.quiz)
      .map(cleanQuestion)
      .filter((q): q is GeneratedQuestion => !!q)
      .slice(0, 4);
    if (!quiz.length) throw new Error(`Chapter ${i + 1} has no quiz`);
    const title = asStr(c.title_he, CHAPTER_TITLES[type]);
    return {
      chapter_index: i + 1,
      chapter_type: type,
      title_he: title.includes(CHAPTER_TITLES[type]) ? title : `${CHAPTER_TITLES[type]}: ${title}`,
      summary_he: asStr(c.summary_he),
      page_range: asStr(c.page_range, String(c.page_range ?? "")),
      cheat_sheet: asArr<string>(c.cheat_sheet).map((b) => asStr(b)).filter(Boolean).slice(0, 6),
      vlogs,
      quiz,
    };
  });
  rebalanceCharacters(chapters);
  const glossary = asArr<Record<string, unknown>>(raw.glossary)
    .map((g) => ({
      term_he: asStr(g.term_he),
      term_en: asStr(g.term_en),
      definition_he: asStr(g.definition_he),
      chapter_index: Math.min(5, Math.max(1, Number(g.chapter_index) || 1)),
    }))
    .filter((g) => g.term_he && g.definition_he);
  return {
    title: asStr(raw.title, "מאמר ללא כותרת"),
    source_language: "en",
    pages_text: pages,
    chapters,
    glossary,
  };
}

function detectLanguage(pages: PageText[]): "en" | "he" {
  const sample = pages.map((p) => p.text).join(" ").slice(0, 20000);
  const he = (sample.match(/[א-ת]/g) || []).length;
  const en = (sample.match(/[A-Za-z]/g) || []).length;
  return he > en ? "he" : "en";
}

/** Full article pipeline: Gemini -> sanitize -> verbatim quote verification. */
export async function processArticle(
  req: ProcessArticleRequest,
  apiKey: string,
  log: (m: string) => void = () => {},
  opts: { budgetMs?: number } = {},
): Promise<GeneratedCourse & { model: string }> {
  let pages = (req.pages_text || []).map((p) => ({ page: Number(p.page), text: normalizeText(p.text) }));
  const { data, model } = await generateJson<GeneratedCourse>({
    apiKey,
    system: COURSE_SYSTEM,
    parts: articleParts(req),
    temperature: 0.75,
    log,
    budgetMs: opts.budgetMs,
    validate: (raw) => {
      const r = raw as unknown as Record<string, unknown>;
      const extracted = asArr<Record<string, unknown>>(r.pages_text)
        .map((p) => ({ page: Number(p.page), text: normalizeText(asStr(p.text)) }))
        .filter((p) => p.page && p.text);
      const usablePages = pages.some((p) => p.text.length > 40) ? pages : extracted;
      return validateCourse(r, usablePages);
    },
  });
  pages = data.pages_text;
  // Verbatim quote verification against the REAL page text.
  if (pages.some((p) => p.text.length > 40)) {
    for (const ch of data.chapters) ch.vlogs = verifyVlogQuotes(ch.vlogs, pages, ch.page_range);
  } else {
    for (const ch of data.chapters) for (const v of ch.vlogs) v.quote_verified = false;
  }
  return { ...data, source_language: req.source_language ?? detectLanguage(pages), model };
}

// ------------------- staged pipeline: outline, then one chapter at a time -------------------
// Smaller requests than the one-shot course: each answers faster, and an overloaded model only costs one
// chapter, not the whole course. The client calls "outline" once, then "chapter" for 1..5 in sequence.

const VLOG_ITEM_SHAPE = `{
  "character_id": "noa" | "maya" | "itay" | "omer",
  "pov_title": string,           // starts with "POV: " e.g. "POV: המוכר בשוק אמר 30 שקל"
  "key_term_he": string,         // the ONE principle this vlog teaches, in Hebrew
  "key_term_en": string,         // the same term in English
  "quote_en": string,            // ONE sentence copied VERBATIM, character-for-character, from the article text (original language)
  "quote_page": number,          // page number where that sentence appears (use the [[PAGE n]] markers)
  "scenes": [ { "sentence_he": string, "scene_type": "face"|"cafe"|"street"|"kitchen"|"campus"|"bus" } ],  // THE SCRIPT: 6-9 sentences in order (~30-60 seconds spoken), one scene per sentence
  "hashtags": string[]           // 3-5, Hebrew and English, each starting with #
}`;

const OUTLINE_SYSTEM = `You are the content engine of "Point of Study" (slogan "POV: הבנת את המאמר"), a website that turns academic articles into a TikTok/Reels-style HEBREW study-vlog feed for Israeli university students aged 20-30.
This step plans the course. The vlogs and quizzes are written later, chapter by chapter.

Return ONLY valid JSON (no markdown) with this exact shape:
{
  "title": string,                       // article title (original language)
  "chapters": [                          // EXACTLY 5, in this order
    {
      "chapter_index": 1..5,
      "chapter_type": "phenomenon" | "theory" | "method" | "findings" | "implications",
      "title_he": string,                // e.g. "התופעה: למה אנחנו טועים בהערכות"
      "summary_he": string,              // 2-3 sentences, plain Hebrew
      "page_range": string,              // source pages, e.g. "3-5"
      "cheat_sheet": string[],           // 4-6 short exam bullet points in Hebrew ("שליף")
      "personas": string[]               // 2-3 of "noa" | "maya" | "itay" | "omer": who presents this chapter's vlogs, in order
    }
  ],
  "glossary": [ { "term_he": string, "term_en": string, "definition_he": string /* ONE sentence */, "chapter_index": 1..5 } ]   // 8-14 terms
}

CHAPTER STRUCTURE:
1 phenomenon = התופעה: מה הבעיה או השאלה המחקרית
2 theory = התיאוריה: הרקע התיאורטי והמושגים המרכזיים
3 method = תהליך המחקר: איך בדקו (משתתפים, ניסוי, כלי מדידה)
4 findings = הממצאים: מה גילו בפועל
5 implications = ההשלכות: מה זה אומר בעולם האמיתי

PERSONA PLAN: across the course every persona appears at least twice, and the same persona never appears twice in a row (also across chapter boundaries).
Never invent facts that are not in the article. All Hebrew text must be grammatical, friendly and student-oriented.`;

const CHAPTER_SYSTEM = `You are the content engine of "Point of Study" (slogan "POV: הבנת את המאמר"), a website that turns academic articles into a TikTok/Reels-style HEBREW study-vlog feed for Israeli university students aged 20-30.
This step writes the vlogs and the quiz for ONE chapter of a course that is already planned.

Return ONLY valid JSON (no markdown) with this exact shape:
{
  "vlogs": [ ${VLOG_ITEM_SHAPE} ],   // one vlog per persona listed for this chapter, in that order
  "quiz": [ { "question_he": string, "options_he": [4 strings], "correct_index": 0..3, "explanation_he": string, "concept_tag": string } ]   // 3-4 questions about THIS chapter
}
${PERSONAS_PROMPT}

VLOG RULES:
- Use exactly the personas listed for this chapter, in that order, each as the speaker of one vlog.
- Each vlog is a first-person everyday Israeli student story (בשוק, בבית קפה, באוטובוס, בדירת סטודנטים, במשמרת בעבודה, בקמפוס) that illustrates ONE clear principle from the chapter, with natural humor and ZERO academic jargon. Natural spoken Israeli Hebrew — NOT a robotic translation. Follow the WRITE FOR THE EAR rules below.
- Each vlog in this chapter teaches a DIFFERENT principle, and doesn't repeat stories from the other chapters' summaries.
- The first time the key term is mentioned in the script, write it as: Hebrew term followed by the English term in parentheses, e.g. "הטיית עיגון (Anchoring Bias)". No other English in the script.
- The script exists ONLY as scenes[] (do not repeat it in another field). Pick scene_type to match where the sentence happens; use "face" for direct talk to camera. Vary scene types.
- Never invent statistics, numbers, participants or conclusions that are not in the article. If you mention a finding, it must be in the text.
- quote_en MUST be an exact sentence from the provided article text (prefer this chapter's pages). Do not paraphrase, translate, fix, or shorten it. Prefer sentences that state the principle.

${WRITE_FOR_THE_EAR}

QUIZ RULES: questions test understanding (not trivia), plausible distractors, explanation_he explains WHY the correct answer is right in 1-2 sentences. concept_tag = short Hebrew concept name.
All Hebrew text must be grammatical, friendly and student-oriented.`;

function cleanPersonas(raw: unknown, fallbackStart: number): CharacterId[] {
  const ids = asArr<string>(raw).filter((c): c is CharacterId => (CHARACTER_IDS as string[]).includes(c)).slice(0, 3);
  return ids.length >= 2 ? ids : [CHARACTER_IDS[fallbackStart % 4], CHARACTER_IDS[(fallbackStart + 1) % 4]];
}

/** Persona plan: never the same persona twice in a row across the whole feed (same-gender swap keeps the grammar right). */
function rebalancePlan(chapters: OutlineChapter[]) {
  let prev: CharacterId | null = null;
  for (const ch of chapters) {
    ch.personas = ch.personas.map((id) => {
      let out = id;
      if (out === prev) {
        const female = out === "noa" || out === "maya";
        out = female ? (out === "noa" ? "maya" : "noa") : out === "itay" ? "omer" : "itay";
      }
      prev = out;
      return out;
    });
  }
}

export function validateOutline(raw: Record<string, unknown>, pages: PageText[]): CourseOutline {
  const rawChapters = asArr<Record<string, unknown>>(raw.chapters);
  if (rawChapters.length < 5) throw new Error(`Expected 5 chapters, got ${rawChapters.length}`);
  const chapters: OutlineChapter[] = rawChapters.slice(0, 5).map((c, i) => {
    const type = CHAPTER_TYPES[i];
    const title = asStr(c.title_he, CHAPTER_TITLES[type]);
    return {
      chapter_index: i + 1,
      chapter_type: type,
      title_he: title.includes(CHAPTER_TITLES[type]) ? title : `${CHAPTER_TITLES[type]}: ${title}`,
      summary_he: asStr(c.summary_he),
      page_range: asStr(c.page_range, String(c.page_range ?? "")),
      cheat_sheet: asArr<string>(c.cheat_sheet).map((b) => asStr(b)).filter(Boolean).slice(0, 6),
      personas: cleanPersonas(c.personas, i * 2),
    };
  });
  rebalancePlan(chapters);
  const glossary = asArr<Record<string, unknown>>(raw.glossary)
    .map((g) => ({
      term_he: asStr(g.term_he),
      term_en: asStr(g.term_en),
      definition_he: asStr(g.definition_he),
      chapter_index: Math.min(5, Math.max(1, Number(g.chapter_index) || 1)),
    }))
    .filter((g) => g.term_he && g.definition_he);
  return { title: asStr(raw.title, "מאמר ללא כותרת"), source_language: "en", pages_text: pages, chapters, glossary };
}

/** Step 3: the course skeleton (no vlogs/quizzes yet). */
export async function processOutline(
  req: ProcessArticleRequest,
  apiKey: string,
  log: (m: string) => void = () => {},
  opts: { budgetMs?: number } = {},
): Promise<CourseOutline & { model: string }> {
  const pages = (req.pages_text || []).map((p) => ({ page: Number(p.page), text: normalizeText(p.text) }));
  const parts = articleParts(req);
  // replace the closing instruction of articleParts (it asks for the full course)
  const last = parts[parts.length - 1];
  last.text = (last.text ?? "").replace("Build the full 5-chapter course JSON now.", "Plan the 5-chapter course now (outline JSON only).");
  const { data, model } = await generateJson<CourseOutline>({
    apiKey,
    system: OUTLINE_SYSTEM,
    parts,
    temperature: 0.6,
    log,
    budgetMs: opts.budgetMs,
    validate: (raw) => {
      const r = raw as unknown as Record<string, unknown>;
      const extracted = asArr<Record<string, unknown>>(r.pages_text)
        .map((p) => ({ page: Number(p.page), text: normalizeText(asStr(p.text)) }))
        .filter((p) => p.page && p.text);
      return validateOutline(r, pages.some((p) => p.text.length > 40) ? pages : extracted);
    },
  });
  return { ...data, source_language: req.source_language ?? detectLanguage(data.pages_text), model };
}

/** The chapter's own pages (±1, via parsePageRange) as source text; the whole article if that's too little. */
function chapterSource(pages: PageText[], pageRange: string): string {
  const MAX_CHARS = 60_000;
  const wanted = new Set(parsePageRange(pageRange, pages));
  let picked = pages.filter((p) => wanted.has(p.page));
  if (picked.map((p) => p.text).join("").length < 1500) picked = pages;
  let body = "";
  for (const p of picked) {
    const chunk = `\n[[PAGE ${p.page}]]\n${p.text}\n`;
    if (body.length + chunk.length > MAX_CHARS) break;
    body += chunk;
  }
  return body;
}

/** Step 4 (once per chapter): vlogs + quiz for chapter `chapter_index` of `outline`. */
export async function processChapter(
  req: ProcessArticleRequest,
  apiKey: string,
  log: (m: string) => void = () => {},
  opts: { budgetMs?: number } = {},
): Promise<ChapterContent & { model: string }> {
  const outline = req.outline;
  const idx = Number(req.chapter_index);
  const ch = outline?.chapters?.find((c) => c.chapter_index === idx);
  if (!outline || !ch) throw new Error(`chapter ${req.chapter_index} is not in the outline`);
  const pages = (outline.pages_text?.length ? outline.pages_text : req.pages_text || []).map((p) => ({
    page: Number(p.page),
    text: normalizeText(p.text),
  }));
  const hasText = pages.some((p) => p.text.length > 40);
  const plan = outline.chapters
    .map((c) => `${c.chapter_index}. ${c.title_he} (pages ${c.page_range}) — ${c.summary_he}`)
    .join("\n");
  const parts: GeminiPart[] = [];
  if (hasText) parts.push({ text: `ARTICLE TEXT FOR THIS CHAPTER (page markers in [[PAGE n]]):\n${chapterSource(pages, ch.page_range)}` });
  else if (req.pdf_base64) parts.push({ inline_data: { mime_type: "application/pdf", data: req.pdf_base64 } });
  parts.push({
    text: `ARTICLE: "${outline.title}"
COURSE PLAN:
${plan}

WRITE CHAPTER ${ch.chapter_index}: ${ch.title_he} (pages ${ch.page_range})
SUMMARY: ${ch.summary_he}
CHEAT SHEET: ${ch.cheat_sheet.join(" | ")}
PERSONAS FOR THIS CHAPTER, IN ORDER: ${ch.personas.join(", ")}
Return the chapter JSON now.`,
  });

  const firstPage = pages[0]?.page ?? 1;
  const { data, model } = await generateJson<ChapterContent>({
    apiKey,
    system: CHAPTER_SYSTEM,
    parts,
    temperature: 0.75,
    log,
    budgetMs: opts.budgetMs,
    validate: (raw) => {
      const r = raw as unknown as Record<string, unknown>;
      const vlogs = asArr<Record<string, unknown>>(r.vlogs)
        .slice(0, 3)
        // The script's grammar follows the persona the model actually wrote as, so keep its choice; the planned
        // persona only fills in a missing one. assembleCourse() then removes back-to-back repeats (same gender).
        .map((v, i) => cleanVlog(v, ch.personas[i] ?? ch.personas[0], firstPage))
        .filter((v) => v.scenes.length > 0);
      if (!vlogs.length) throw new Error(`Chapter ${idx} has no vlogs`);
      const quiz = asArr<Record<string, unknown>>(r.quiz)
        .map(cleanQuestion)
        .filter((q): q is GeneratedQuestion => !!q)
        .slice(0, 4);
      if (!quiz.length) throw new Error(`Chapter ${idx} has no quiz`);
      return { chapter_index: idx, vlogs, quiz };
    },
  });
  if (hasText) data.vlogs = verifyVlogQuotes(data.vlogs, pages, ch.page_range);
  else for (const v of data.vlogs) v.quote_verified = false;
  return { ...data, model };
}

/** Joins the outline and the five chapters' content into the course the website stores. */
export function assembleCourse(outline: CourseOutline, contents: ChapterContent[]): GeneratedCourse {
  const chapters: GeneratedChapter[] = outline.chapters.map((c) => {
    const content = contents.find((x) => x.chapter_index === c.chapter_index);
    if (!content) throw new Error(`missing content for chapter ${c.chapter_index}`);
    const { personas: _personas, ...rest } = c;
    return { ...rest, vlogs: content.vlogs, quiz: content.quiz };
  });
  rebalanceCharacters(chapters);
  return {
    title: outline.title,
    source_language: outline.source_language,
    pages_text: outline.pages_text,
    chapters,
    glossary: outline.glossary,
  };
}

// ---------------------------- remediation ----------------------------

const REMEDIATE_SYSTEM = `You are the adaptive-tutoring engine of "Point of Study", a Hebrew study-vlog website for Israeli students.
A student says they did not fully understand a concept. Diagnose the likely misconception and produce reinforcement.

Return ONLY valid JSON:
{
  "card": { "diagnosis_he": string /* 1 sentence: what they probably confused */, "simple_explanation_he": string /* 3-4 very simple sentences, zero jargon */ },
  "vlog": { "character_id": "noa"|"maya"|"itay"|"omer", "pov_title": string /* starts with "POV: " */, "key_term_he": string, "key_term_en": string, "quote_en": string /* VERBATIM sentence from the source text */, "quote_page": number, "scenes": [{"sentence_he": string, "scene_type": "face"|"cafe"|"street"|"kitchen"|"campus"|"bus"}] /* THE SCRIPT: 6-8 sentences, one per scene */, "hashtags": string[] },
  "question": { "question_he": string, "options_he": [4 strings], "correct_index": 0..3, "explanation_he": string, "concept_tag": string }
}
${PERSONAS_PROMPT}
${WRITE_FOR_THE_EAR}
The remedial vlog must use a COMPLETELY DIFFERENT everyday scenario from typical examples, and preferably a persona NOT in the "used" list. Write the key term the first time as "מונח עברי (English Term)". No invented statistics. The question checks exactly the weak concept.`;

export async function remediate(
  req: RemediateRequest,
  apiKey: string,
  log: (m: string) => void = () => {},
  opts: { budgetMs?: number } = {},
): Promise<GeneratedRemediation & { model: string }> {
  const pages = (req.pages_text || []).map((p) => ({ page: Number(p.page), text: normalizeText(p.text) }));
  const unused = CHARACTER_IDS.filter((c) => !req.used_characters.includes(c));
  const preferred = unused[0] ?? CHARACTER_IDS[Math.floor(Math.random() * 4)];
  let source = "";
  for (const p of pages) {
    if (source.length > 40_000) break;
    source += `\n[[PAGE ${p.page}]]\n${p.text}\n`;
  }
  const userText = `CHAPTER: ${req.chapter.title_he} (pages ${req.chapter.page_range})
SUMMARY: ${req.chapter.summary_he}
CHEAT SHEET: ${req.chapter.cheat_sheet.join(" | ")}
MODE: ${req.mode === "concept" ? "the student tapped 'לא הבנתי' on a single concept" : "end-of-chapter reinforcement"}
CONCEPTS THE STUDENT MARKED AS WEAK: ${req.concept_chips.join(", ") || "(none selected)"}
STUDENT'S OWN WORDS: ${req.free_text || "(none)"}
WRONG QUIZ ANSWERS: ${
    req.wrong_answers.length
      ? req.wrong_answers.map((w) => `Q: ${w.question_he} | chose: ${w.chosen_he} | correct: ${w.correct_he} | concept: ${w.concept_tag}`).join("\n")
      : "(none)"
  }
USED PERSONAS IN THIS CHAPTER: ${req.used_characters.join(", ") || "(none)"} — prefer "${preferred}".
SOURCE TEXT:${source || " (not available — then quote_en may be an empty string)"}`;

  const { data, model } = await generateJson<GeneratedRemediation>({
    apiKey,
    system: REMEDIATE_SYSTEM,
    parts: [{ text: userText }],
    temperature: 0.85,
    log,
    budgetMs: opts.budgetMs,
    validate: (raw) => {
      const r = raw as unknown as Record<string, unknown>;
      const card = (r.card ?? {}) as Record<string, unknown>;
      const question = cleanQuestion((r.question ?? {}) as Record<string, unknown>);
      if (!question) throw new Error("missing question");
      const vlog = cleanVlog((r.vlog ?? {}) as Record<string, unknown>, preferred, pages[0]?.page ?? 1);
      if (!vlog.scenes.length) throw new Error("missing vlog");
      return {
        card: {
          diagnosis_he: asStr(card.diagnosis_he, "נראה שהמושג עוד לא התיישב עד הסוף."),
          simple_explanation_he: asStr(card.simple_explanation_he),
        },
        vlog,
        question,
      };
    },
  });
  if (pages.some((p) => p.text.length > 40) && data.vlog.quote_en) {
    data.vlog = verifyVlogQuotes([data.vlog], pages, req.chapter.page_range)[0];
  } else {
    data.vlog.quote_verified = false;
  }
  return { ...data, model };
}

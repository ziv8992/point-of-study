import { test } from "node:test";
import assert from "node:assert/strict";
import { assembleCourse, processChapter, processOutline } from "@shared/pipeline";
import type { ChapterContent } from "@shared/types";

const reply = (obj: unknown) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }), { status: 200 });

const pages = [1, 2, 3, 4, 5].map((page) => ({ page, text: `Page ${page}. People rely on a limited number of heuristic principles in situation ${page}.` }));
const req = { title: "T", original_filename: "t.pdf", pages_text: pages };

const outlineJson = {
  title: "Judgment under uncertainty",
  chapters: ["phenomenon", "theory", "method", "findings", "implications"].map((t, i) => ({
    chapter_index: i + 1, chapter_type: t, title_he: `כותרת ${i + 1}`, summary_he: "סיכום", page_range: String(i + 1),
    cheat_sheet: ["א", "ב", "ג", "ד"], personas: i % 2 ? ["itay", "noa"] : ["noa", "itay"],
  })),
  glossary: [{ term_he: "היוריסטיקה", term_en: "Heuristic", definition_he: "קיצור דרך.", chapter_index: 1 }],
};
const chapterJson = (i: number) => ({
  vlogs: [
    { character_id: "noa", pov_title: "POV: בשוק", key_term_he: "עיגון", key_term_en: "Anchoring", quote_en: `People rely on a limited number of heuristic principles in situation ${i}.`, quote_page: i,
      scenes: [{ sentence_he: "הייתי בשוק.", scene_type: "street" }, { sentence_he: "ואז הבנתי.", scene_type: "face" }], hashtags: ["#עיגון"] },
  ],
  quiz: [{ question_he: "מה?", options_he: ["א", "ב", "ג", "ד"], correct_index: 1, explanation_he: "כי.", concept_tag: "עיגון" }],
});

test("outline → five chapters one by one → assembled course", async () => {
  const sent: string[] = [];
  let call = 0;
  globalThis.fetch = (async (_url: string, init?: { body?: string }) => {
    const body = JSON.parse(init!.body!);
    sent.push(body.contents[0].parts.map((p: { text?: string }) => p.text ?? "").join(" "));
    return reply(call++ === 0 ? outlineJson : chapterJson(call - 1));
  }) as typeof fetch;

  const outline = await processOutline(req, "k");
  assert.equal(outline.chapters.length, 5);
  // persona plan: no persona twice in a row across chapter boundaries
  const flat = outline.chapters.flatMap((c) => c.personas);
  flat.forEach((p, i) => i && assert.notEqual(p, flat[i - 1], `repeat at ${i}: ${flat}`));

  const contents: ChapterContent[] = [];
  for (let i = 1; i <= 5; i++) contents.push(await processChapter({ ...req, pages_text: [], mode: "chapter", outline, chapter_index: i }, "k"));
  assert.ok(sent[0].includes("outline JSON only"));
  assert.ok(sent[3].includes("WRITE CHAPTER 3") && sent[3].includes("[[PAGE 3]]"), "chapter request carries its own pages");
  assert.ok(contents.every((c) => c.vlogs[0].quote_verified), "quotes verified against the page text");

  const course = assembleCourse(outline, contents);
  assert.equal(course.chapters.length, 5);
  assert.ok(course.chapters.every((c) => c.vlogs.length && c.quiz.length && !("personas" in c)));
  assert.equal(course.chapters[2].title_he.startsWith("תהליך המחקר"), true);
  assert.equal(course.glossary.length, 1);
});

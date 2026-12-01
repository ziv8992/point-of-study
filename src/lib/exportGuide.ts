// Builds a clean, printable HTML study guide for a course and downloads it.
import { CHAPTER_META } from "./characters";
import type { Course } from "./types";

const esc = (s: string) => (s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function buildStudyGuideHtml(course: Course): string {
  const chapters = course.chapters
    .map((ch) => {
      const quotes = ch.vlogs
        .filter((v) => v.quote_en)
        .map(
          (v) =>
            `<li><b>${esc(v.key_term_he)}</b> <bdi dir="ltr">(${esc(v.key_term_en)})</bdi><blockquote dir="ltr">“${esc(v.quote_en)}” <span class="pg">p. ${v.quote_page ?? "?"}</span></blockquote></li>`,
        )
        .join("");
      const quiz = ch.quiz_questions
        .filter((q) => !q.is_remedial)
        .map(
          (q, i) =>
            `<li><b>${i + 1}. ${esc(q.question_he)}</b><ol type="א">${q.options_he
              .map((o, j) => `<li${j === q.correct_index ? ' class="ok"' : ""}>${esc(o)}</li>`)
              .join("")}</ol><p class="ex">💡 ${esc(q.explanation_he)}</p></li>`,
        )
        .join("");
      const terms = course.glossary_terms
        .filter((g) => g.chapter_index === ch.chapter_index)
        .map((g) => `<tr><td><b>${esc(g.term_he)}</b></td><td dir="ltr">${esc(g.term_en)}</td><td>${esc(g.definition_he)}</td></tr>`)
        .join("");
      return `<section>
  <h2>${CHAPTER_META[ch.chapter_type]?.emoji ?? ""} פרק ${ch.chapter_index}: ${esc(ch.title_he)}</h2>
  <p class="meta">עמודים במקור: <bdi dir="ltr">${esc(ch.page_range)}</bdi> · ${ch.status === "completed" ? "✅ הושלם" : "⏳ טרם הושלם"}</p>
  <p>${esc(ch.summary_he)}</p>
  <h3>⚡ שליף למבחן</h3><ul>${ch.cheat_sheet.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
  ${terms ? `<h3>📖 מילון מושגים</h3><table>${terms}</table>` : ""}
  ${quotes ? `<h3>✓ ציטוטים מאומתים מהמקור</h3><ul>${quotes}</ul>` : ""}
  ${quiz ? `<h3>📝 שאלות תרגול</h3><ul class="quiz">${quiz}</ul>` : ""}
</section>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>מדריך לימוד — ${esc(course.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;700;800&family=Rubik:wght@700;900&display=swap" rel="stylesheet">
<style>
body{font-family:Heebo,Arial,sans-serif;color:#111827;max-width:860px;margin:0 auto;padding:32px 20px;line-height:1.6;background:#fff}
h1{font-family:Rubik,sans-serif;font-size:28px;margin:0}h2{font-family:Rubik,sans-serif;color:#FF2D6F;border-bottom:3px solid #25D7E0;padding-bottom:6px;margin-top:36px}
h3{margin:18px 0 6px}.meta{color:#4B5563;font-size:14px}.brand{color:#4B5563;margin:4px 0 24px}
blockquote{margin:6px 0;padding:8px 12px;background:#F6F7FB;border-left:4px solid #25D7E0;font-style:italic;text-align:left}
.pg{font-style:normal;color:#4B5563;font-size:12px}table{border-collapse:collapse;width:100%}td{border:1px solid #e5e7eb;padding:6px 8px;vertical-align:top}
.quiz>li{margin-bottom:12px;list-style:none}.ok{color:#059669;font-weight:700}.ex{color:#4B5563;font-size:14px;margin:4px 0}
.btn{position:fixed;left:20px;top:20px;background:#FF2D6F;color:#fff;border:0;border-radius:999px;padding:10px 18px;font-weight:700;cursor:pointer}
section{page-break-inside:avoid}@media print{.btn{display:none}}
</style></head><body>
<button class="btn" onclick="window.print()">🖨️ הדפסה / שמירה כ-PDF</button>
<h1>${esc(course.title)}</h1>
<p class="brand">Point of Study · POV: הבנת את המאמר · מדריך לימוד מסכם</p>
${chapters}
</body></html>`;
}

export function downloadStudyGuide(course: Course) {
  const blob = new Blob([buildStudyGuideHtml(course)], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `study-guide-${course.title.slice(0, 40).replace(/[^\w֐-׿]+/g, "-")}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

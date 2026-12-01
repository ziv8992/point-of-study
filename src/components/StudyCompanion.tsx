"use client";
import { useState } from "react";
import { BadgeCheck, BookA, Quote, Zap } from "lucide-react";
import type { Chapter, Course, Vlog } from "@/lib/types";

export function StudyCompanion({
  course,
  chapter,
  currentVlog,
  onQuote,
}: {
  course: Course;
  chapter: Chapter;
  currentVlog: Vlog | null;
  onQuote: (v: Vlog) => void;
}) {
  const [allTerms, setAllTerms] = useState(false);
  const terms = course.glossary_terms.filter((g) => allTerms || g.chapter_index === chapter.chapter_index);
  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-white p-4 shadow-card">
        <h3 className="mb-1 font-display font-extrabold">{chapter.title_he}</h3>
        <p className="text-sm leading-relaxed text-ink-soft">{chapter.summary_he}</p>
        <p className="mt-1 text-xs font-semibold text-ink-soft">
          עמודים במקור: <bdi dir="ltr">{chapter.page_range}</bdi>
        </p>
      </section>

      <section className="rounded-3xl bg-white p-4 shadow-card">
        <h3 className="mb-2 flex items-center gap-2 font-display font-extrabold">
          <Zap size={18} className="text-pink" /> שליף
        </h3>
        <ul className="space-y-1.5">
          {chapter.cheat_sheet.map((b, i) => (
            <li key={i} className="flex gap-2 text-sm leading-snug">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pink" />
              {b}
            </li>
          ))}
        </ul>
      </section>

      {currentVlog?.quote_en && (
        <section className="rounded-3xl bg-white p-4 shadow-card">
          <h3 className="mb-2 flex items-center gap-2 font-display font-extrabold">
            <Quote size={18} className="text-cyan" /> ציטוט מהמקור
          </h3>
          <button onClick={() => onQuote(currentVlog)} className="w-full text-right">
            <p dir="ltr" className="line-clamp-4 rounded-xl border-l-4 border-cyan bg-canvas p-3 text-left text-sm italic">
              “{currentVlog.quote_en}”
            </p>
            <div className="mt-2 flex items-center gap-2 text-xs">
              {currentVlog.quote_verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-700">
                  <BadgeCheck size={12} /> ✓ אומת במקור
                </span>
              )}
              <span dir="ltr" className="font-semibold text-ink-soft">
                p. {currentVlog.quote_page}
              </span>
              <span className="mr-auto font-semibold text-pink">לפסקה המלאה ←</span>
            </div>
          </button>
        </section>
      )}

      <section className="rounded-3xl bg-white p-4 shadow-card">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display font-extrabold">
            <BookA size={18} className="text-pink" /> מילון מושגים
          </h3>
          <button onClick={() => setAllTerms(!allTerms)} className="text-xs font-bold text-ink-soft hover:text-pink">
            {allTerms ? "רק הפרק הזה" : "כל המושגים"}
          </button>
        </div>
        {terms.length ? (
          <dl className="space-y-2.5">
            {terms.map((t) => (
              <div key={t.id}>
                <dt className="text-sm font-bold">
                  {t.term_he} {t.term_en && <bdi dir="ltr" className="font-semibold text-ink-soft">({t.term_en})</bdi>}
                </dt>
                <dd className="text-sm text-ink-soft">{t.definition_he}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-ink-soft">אין מושגים לפרק הזה.</p>
        )}
      </section>
    </div>
  );
}

"use client";
import { CheckCircle2, Lock } from "lucide-react";
import { CHAPTER_META } from "@/lib/characters";
import type { Course } from "@/lib/types";

export function ChapterMap({ course, activeId, onSelect }: { course: Course; activeId: string; onSelect: (id: string) => void }) {
  const done = course.chapters.filter((c) => c.status === "completed").length;
  const pct = Math.round((done / (course.chapters.length || 5)) * 100);
  return (
    <div>
      <h2 className="mb-1 font-display text-lg font-extrabold">מפת פרקים</h2>
      <p className="mb-2 text-sm text-ink-soft">
        {done}/{course.chapters.length} פרקים הושלמו
      </p>
      <div className="mb-4 h-2.5 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-gradient-to-l from-pink to-cyan transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
      <ol className="relative space-y-2">
        {course.chapters.map((ch) => {
          const meta = CHAPTER_META[ch.chapter_type];
          const locked = ch.status === "locked";
          const active = ch.id === activeId;
          return (
            <li key={ch.id}>
              <button
                disabled={locked}
                onClick={() => onSelect(ch.id)}
                className={`flex w-full items-start gap-3 rounded-2xl p-3 text-right transition ${
                  active ? "bg-white shadow-card ring-2 ring-pink" : locked ? "opacity-55" : "bg-white/70 hover:bg-white"
                }`}
              >
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${
                    ch.status === "completed" ? "bg-emerald-100" : active ? "bg-pink-soft" : "bg-canvas"
                  }`}
                >
                  {locked ? <Lock size={18} className="text-ink-soft" /> : meta?.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 text-xs font-bold text-ink-soft">
                    פרק {ch.chapter_index} · {meta?.label}
                    {ch.status === "completed" && <CheckCircle2 size={14} className="text-emerald-500" />}
                  </span>
                  <span className="line-clamp-2 block text-sm font-bold leading-snug">{ch.title_he.replace(/^[^:]+:\s*/, "")}</span>
                  <span className="text-xs text-ink-soft" dir="ltr">
                    pp. {ch.page_range}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

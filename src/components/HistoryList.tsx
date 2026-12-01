"use client";
import Link from "next/link";
import { Play, Share2, Trash2 } from "lucide-react";
import type { CourseSummary } from "@/lib/types";

export function HistoryList({
  courses,
  onShare,
  onDelete,
}: {
  courses: CourseSummary[];
  onShare: (c: CourseSummary) => void;
  onDelete: (c: CourseSummary) => void;
}) {
  if (!courses.length) return <p className="text-ink-soft">עוד אין קורסים. העלו מאמר ראשון!</p>;
  return (
    <ul className="space-y-3">
      {courses.map((c) => {
        const pct = Math.round((c.completed / (c.total || 5)) * 100);
        return (
          <li key={c.id} className="rounded-2xl bg-white p-4 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {c.is_demo && <span className="shrink-0 rounded-full bg-cyan-soft px-2 py-0.5 text-xs font-bold text-ink">מאמר לדוגמה</span>}
                  <h3 className="truncate font-bold" dir="auto">
                    {c.title}
                  </h3>
                </div>
                <p className="mt-0.5 text-sm text-ink-soft">
                  {c.completed}/{c.total} פרקים הושלמו
                  {!c.is_demo && ` · ${new Date(c.created_at).toLocaleDateString("he-IL")}`}
                </p>
              </div>
              <span className="shrink-0 font-display text-lg font-extrabold text-pink" dir="ltr">
                {pct}%
              </span>
            </div>
            <div className="my-3 h-2 overflow-hidden rounded-full bg-canvas">
              <div className="h-full rounded-full bg-gradient-to-l from-pink to-cyan transition-all" style={{ width: `${pct}%` }} />
            </div>
            <div className="flex gap-2">
              <Link href={`/course/${c.id}`} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-pink py-2 text-sm font-bold text-white">
                <Play size={16} /> פתיחה
              </Link>
              <button onClick={() => onShare(c)} className="flex items-center gap-1.5 rounded-xl bg-canvas px-3 py-2 text-sm font-bold" aria-label="שיתוף">
                <Share2 size={16} /> <span className="hidden sm:inline">שיתוף</span>
              </button>
              <button onClick={() => onDelete(c)} className="flex items-center gap-1.5 rounded-xl bg-canvas px-3 py-2 text-sm font-bold text-ink-soft hover:text-pink" aria-label="מחיקה">
                <Trash2 size={16} /> <span className="hidden sm:inline">{c.is_demo ? "איפוס" : "מחיקה"}</span>
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

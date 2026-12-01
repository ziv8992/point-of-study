"use client";
import { BadgeCheck, FileText } from "lucide-react";
import { Modal } from "./Modal";
import type { Vlog } from "@/lib/types";

function highlight(paragraph: string, quote: string) {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  const p = norm(paragraph);
  const q = norm(quote).replace(/\.\.\.$/, "");
  const idx = p.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0 || !q) return <>{p}</>;
  return (
    <>
      {p.slice(0, idx)}
      <mark className="rounded bg-cyan/30 px-0.5 text-ink">{p.slice(idx, idx + q.length)}</mark>
      {p.slice(idx + q.length)}
    </>
  );
}

export function QuoteModal({ vlog, onClose }: { vlog: Vlog | null; onClose: () => void }) {
  return (
    <Modal
      open={!!vlog}
      onClose={onClose}
      wide
      title={
        <span className="flex items-center gap-2">
          <FileText size={20} className="text-pink" /> מהמקור — עמוד <bdi dir="ltr">{vlog?.quote_page ?? "?"}</bdi>
        </span>
      }
    >
      {vlog && (
        <>
          {vlog.quote_verified ? (
            <span className="mb-3 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-700">
              <BadgeCheck size={16} /> ✓ אומת במקור — ציטוט מילה במילה מתוך ה-PDF
            </span>
          ) : (
            <span className="mb-3 inline-flex rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-700">לא ניתן לאמת (אין שכבת טקסט)</span>
          )}
          <blockquote dir="ltr" className="mb-4 rounded-2xl border-l-4 border-cyan bg-canvas p-4 text-left font-medium italic">
            “{vlog.quote_en}”
          </blockquote>
          {vlog.source_paragraph && (
            <>
              <div className="mb-1 text-sm font-bold text-ink-soft">הפסקה המלאה מהעמוד:</div>
              <p dir="ltr" className="text-left text-[15px] leading-relaxed text-ink">
                {highlight(vlog.source_paragraph, vlog.quote_en)}
              </p>
            </>
          )}
        </>
      )}
    </Modal>
  );
}

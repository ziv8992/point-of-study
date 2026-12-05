"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Check, Loader2, RotateCcw, X } from "lucide-react";
import { useApp } from "./Providers";
import { extractPdf, fileToBase64 } from "@/lib/pdf";
import { processArticleAI } from "@/lib/ai";
import { createCourse, uploadPdf } from "@/lib/repo";
import type { GeneratedCourse, PageText } from "@/lib/types";

const STEPS = ["מעלים את הקובץ...", "קוראים את המאמר...", "מחלקים לפרקים...", "כותבים וולוגים ושאלות...", "שומרים את הקורס..."];

export function ProcessingFlow({ file, onDone, onCancel }: { file: File; onDone: (courseId: string) => void; onCancel: () => void }) {
  const { user } = useApp();
  const [step, setStep] = useState(0);
  const [pct, setPct] = useState(2);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const cache = useRef<{ pdfPath?: string | null; pages?: PageText[]; lang?: "en" | "he"; b64?: string; gen?: GeneratedCourse }>({});
  const creep = useRef<number | null>(null);
  const started = useRef(false);

  const stopCreep = () => {
    if (creep.current) clearInterval(creep.current);
    creep.current = null;
  };

  const run = useCallback(async () => {
    if (!user) return;
    setError(null);
    setErrorDetail(null);
    const c = cache.current;
    try {
      // 1. upload
      if (c.pdfPath === undefined) {
        setStep(0);
        setPct(5);
        try {
          c.pdfPath = await uploadPdf(user, file);
        } catch {
          c.pdfPath = null; // storage optional — keep going
        }
        setPct(15);
      }
      // 2. read
      if (!c.pages) {
        setStep(1);
        const r = await extractPdf(file, (p) => setPct(15 + Math.round(p * 20)));
        c.pages = r.pages;
        c.lang = r.language;
        if (r.needsMultimodal) {
          if (file.size > 15 * 1024 * 1024) throw new Error("הקובץ סרוק וגדול מדי לעיבוד (מקסימום 15MB).");
          c.b64 = await fileToBase64(file);
        }
        setPct(35);
      }
      // 3 + 4. AI
      if (!c.gen) {
        setStep(2);
        const t0 = Date.now();
        creep.current = window.setInterval(() => {
          const s = (Date.now() - t0) / 1000;
          setStep(s > 9 ? 3 : 2);
          setPct(Math.min(88, 35 + Math.round(53 * (1 - Math.exp(-s / 70)))));
          setSlow(s > 75);
        }, 400);
        c.gen = await processArticleAI({
          title: file.name.replace(/\.pdf$/i, ""),
          original_filename: file.name,
          source_language: c.lang,
          pages_text: c.pages,
          pdf_base64: c.b64,
        });
        stopCreep();
        setPct(90);
      }
      // 5. save
      setStep(4);
      const id = await createCourse(user, c.gen, { original_filename: file.name, pdf_url: c.pdfPath ?? null });
      setPct(100);
      setTimeout(() => onDone(id), 500);
    } catch (e) {
      stopCreep();
      setSlow(false);
      setErrorDetail((e as { detail?: string })?.detail ?? null);
      const msg = (e as Error)?.message;
      setError(msg && /[א-ת]/.test(msg) ? msg : "משהו השתבש בעיבוד המאמר. בדקו את החיבור ונסו שוב.");
    }
  }, [file, user, onDone]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run();
    return stopCreep;
  }, [run]);

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-white/90 p-4 backdrop-blur">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-card">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold">מכינים לכם את הפיד 🎬</h2>
          {error && (
            <button onClick={onCancel} className="rounded-full p-1.5 text-ink-soft hover:bg-canvas" aria-label="סגירה">
              <X size={20} />
            </button>
          )}
        </div>
        <p className="mb-5 truncate text-sm text-ink-soft" dir="ltr" style={{ textAlign: "right" }}>
          {file.name}
        </p>
        <div className="mb-2 flex justify-between text-sm font-bold">
          <span>{STEPS[step]}</span>
          <span dir="ltr">{pct}%</span>
        </div>
        <div className={`${slow && !error ? "mb-2" : "mb-6"} h-3 overflow-hidden rounded-full bg-canvas`}>
          <motion.div className="h-full rounded-full bg-gradient-to-l from-pink to-cyan" animate={{ width: `${pct}%` }} transition={{ ease: "easeOut" }} />
        </div>
        {slow && !error && <p className="mb-4 text-xs text-ink-soft">מאמר ארוך לוקח קצת יותר זמן, עד כמה דקות. אפשר להשאיר את החלון פתוח ☕</p>}
        <ol className="space-y-2.5">
          {STEPS.map((s, i) => {
            const done = i < step || pct === 100;
            const active = i === step && !error && pct < 100;
            const failed = i === step && !!error;
            return (
              <li key={s} className={`flex items-center gap-3 text-sm ${i > step ? "text-gray-400" : "text-ink"}`}>
                <span
                  className={`grid h-7 w-7 place-items-center rounded-full ${
                    done ? "bg-cyan text-white" : failed ? "bg-pink text-white" : active ? "bg-pink-soft text-pink" : "bg-canvas"
                  }`}
                >
                  {done ? <Check size={16} /> : failed ? <AlertTriangle size={14} /> : active ? <Loader2 size={16} className="animate-spin" /> : i + 1}
                </span>
                {s}
              </li>
            );
          })}
        </ol>
        {error && (
          <div className="mt-6 rounded-2xl border border-pink/30 bg-pink-soft p-4">
            <div className="mb-1 flex items-center gap-2 font-bold text-pink">
              <AlertTriangle size={18} /> אופס, זה לא הצליח
            </div>
            <p className={`${errorDetail ? "mb-1" : "mb-3"} text-sm text-ink`}>{error}</p>
            {errorDetail && (
              <p className="mb-3 text-xs text-ink-soft" dir="ltr" style={{ textAlign: "right" }}>
                {errorDetail}
              </p>
            )}
            <div className="flex gap-2">
              <button onClick={run} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-pink py-2.5 font-bold text-white">
                <RotateCcw size={16} /> נסה שוב
              </button>
              <button onClick={onCancel} className="rounded-xl bg-white px-4 py-2.5 font-bold text-ink-soft">
                ביטול
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

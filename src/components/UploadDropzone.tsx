"use client";
import { useRef, useState } from "react";
import { FileUp } from "lucide-react";

export function UploadDropzone({ onFile, onError }: { onFile: (f: File) => void; onError: (m: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const accept = (f?: File | null) => {
    if (!f) return;
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) return onError("אפשר להעלות רק קובצי PDF");
    if (f.size > 25 * 1024 * 1024) return onError("הקובץ גדול מדי (מקסימום 25MB)");
    onFile(f);
  };
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => input.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        accept(e.dataTransfer.files?.[0]);
      }}
      className={`group cursor-pointer rounded-3xl border-2 border-dashed p-8 text-center transition md:p-12 ${
        over ? "border-pink bg-pink-soft" : "border-gray-300 bg-white hover:border-pink hover:bg-pink-soft/40"
      }`}
    >
      <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => accept(e.target.files?.[0])} />
      <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-pink to-cyan text-white shadow-glow transition group-hover:scale-105">
        <FileUp size={30} />
      </div>
      <h2 className="font-display text-2xl font-extrabold">העלו מאמר אקדמי</h2>
      <p className="mt-1 text-ink-soft">גררו לכאן PDF או לחצו לבחירה · אנגלית או עברית</p>
      <span className="mt-5 inline-block rounded-full bg-pink px-6 py-3 font-bold text-white shadow-glow">בחירת קובץ PDF</span>
    </div>
  );
}

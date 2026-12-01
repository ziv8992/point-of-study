"use client";
import { useMemo } from "react";
import { chunkTokens, tokenize } from "@/lib/tts";

/** Karaoke subtitle pill: 4–5 words at a time, current word highlighted, English isolated with <bdi>. */
export function Karaoke({ sentence, wordIdx, accent }: { sentence: string; wordIdx: number; accent: string }) {
  const chunks = useMemo(() => chunkTokens(tokenize(sentence), 5), [sentence]);
  const chunk = chunks.find((c) => c.some((t) => t.spoken && t.wordIndex === wordIdx)) ??
    chunks.find((c) => c.some((t) => t.wordIndex >= wordIdx)) ??
    chunks[chunks.length - 1] ??
    [];
  return (
    <div className="mx-auto w-fit max-w-[92%] rounded-2xl bg-black/75 px-4 py-2.5 text-center backdrop-blur-md">
      <p className="font-display text-[19px] font-bold leading-snug text-white sm:text-[21px]" dir="rtl">
        {chunk.map((t, i) => {
          const cur = t.wordIndex === wordIdx;
          const past = t.wordIndex < wordIdx;
          const style = cur ? { color: accent, textShadow: `0 0 14px ${accent}66` } : undefined;
          const cls = `inline-block transition-all duration-150 ${cur ? "scale-110" : past ? "text-white" : "text-white/65"}`;
          return (
            <span key={i}>
              {t.latin ? (
                <bdi dir="ltr" className={cls} style={style}>
                  {t.text}
                </bdi>
              ) : (
                <span className={cls} style={style}>
                  {t.text}
                </span>
              )}{" "}
            </span>
          );
        })}
      </p>
    </div>
  );
}

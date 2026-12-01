"use client";
import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { QuestionBlock } from "./QuizCard";
import type { QuizQuestion, RemediationCard } from "@/lib/types";

export function RemedyCard({ card }: { card: RemediationCard }) {
  return (
    <div className="flex h-full w-full flex-col justify-center bg-gradient-to-br from-cyan-soft via-white to-pink-soft p-6 lg:rounded-[28px] lg:shadow-card">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-cyan text-white shadow">
        <Lightbulb size={30} />
      </div>
      <h2 className="font-display text-2xl font-black">הסבר פשוט שסוגר את הפינה</h2>
      <div className="mt-4 rounded-2xl bg-white/80 p-4 shadow-sm">
        <div className="mb-1 text-xs font-bold text-pink">🩺 האבחנה</div>
        <p className="font-semibold">{card.diagnosis_he}</p>
      </div>
      <p className="mt-4 text-[17px] leading-relaxed">{card.simple_explanation_he}</p>
      <p className="mt-6 text-sm font-semibold text-ink-soft">↓ גללו לוולוג חיזוק עם סיפור אחר לגמרי</p>
    </div>
  );
}

export function VerifyCard({ q, onCorrect, onWrong }: { q: QuizQuestion; onCorrect: () => void; onWrong: () => void }) {
  const [res, setRes] = useState<boolean | null>(null);
  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-white p-5 lg:rounded-[28px] lg:shadow-card">
      <span className="mb-4 w-fit rounded-full bg-cyan-soft px-3 py-1 text-xs font-bold">שאלת אימות 🔓 · תשובה נכונה פותחת את הפרק הבא</span>
      <div className="my-auto">
        <QuestionBlock
          q={q}
          onAnswer={(ok) => {
            setRes(ok);
            if (ok) onCorrect();
            else onWrong();
          }}
        />
        {res === false && <p className="mt-3 text-center text-sm font-semibold text-ink-soft">אפשר לגלול למעלה לבוחן ולבקש עוד חיזוק 💪</p>}
      </div>
    </div>
  );
}

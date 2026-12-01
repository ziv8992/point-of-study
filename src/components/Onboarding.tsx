"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const CARDS = [
  { emoji: "📄", title: "מעלים מאמר", body: "PDF באנגלית או בעברית. אנחנו קוראים אותו ומחלקים ל-5 פרקים: תופעה, תיאוריה, שיטה, ממצאים והשלכות." },
  { emoji: "🎬", title: "גוללים וולוגים", body: "נועה, מאיה, איתי ועומר מסבירים כל רעיון בסיפור יומיומי — עם כתוביות קריוקי וציטוט מקורי מאומת מהמאמר." },
  { emoji: "✅", title: "בוחנים ומתחזקים", body: "בסוף כל פרק יש בוחן קצר. לא הבנתם? לוחצים 'צריך חיזוק' ומקבלים הסבר ווולוג חדש בדיוק על מה שחסר." },
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const last = i === CARDS.length - 1;
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-white p-6 text-center shadow-card">
        <button onClick={onDone} className="absolute left-4 top-4 rounded-full bg-canvas px-3 py-1 text-sm font-bold text-ink-soft hover:text-ink">
          דלג
        </button>
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="pt-6">
            <div className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-pink-soft to-cyan-soft text-4xl">{CARDS[i].emoji}</div>
            <h2 className="font-display text-2xl font-extrabold">{CARDS[i].title}</h2>
            <p className="mt-2 text-ink-soft">{CARDS[i].body}</p>
          </motion.div>
        </AnimatePresence>
        <div className="mt-6 flex justify-center gap-1.5">
          {CARDS.map((_, j) => (
            <span key={j} className={`h-2 rounded-full transition-all ${j === i ? "w-6 bg-pink" : "w-2 bg-gray-200"}`} />
          ))}
        </div>
        <button onClick={() => (last ? onDone() : setI(i + 1))} className="mt-6 w-full rounded-xl bg-pink py-3 font-bold text-white shadow-glow">
          {last ? "יאללה, מתחילים!" : "הבא"}
        </button>
      </div>
    </div>
  );
}

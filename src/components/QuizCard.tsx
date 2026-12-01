"use client";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Loader2, RotateCcw, X } from "lucide-react";
import type { Chapter, QuizQuestion } from "@/lib/types";

export interface WrongAnswer {
  question_he: string;
  chosen_he: string;
  correct_he: string;
  concept_tag: string;
}

export function QuestionBlock({
  q,
  onAnswer,
  index,
  total,
}: {
  q: QuizQuestion;
  onAnswer: (correct: boolean, chosen: number) => void;
  index?: number;
  total?: number;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const answered = chosen !== null;
  return (
    <div>
      {total !== undefined && (
        <div className="mb-2 text-xs font-bold text-ink-soft">
          שאלה {index! + 1} מתוך {total}
        </div>
      )}
      <h3 className="mb-4 font-display text-lg font-bold leading-snug">{q.question_he}</h3>
      <div className="space-y-2">
        {q.options_he.map((o, i) => {
          const isCorrect = i === q.correct_index;
          const state = !answered ? "idle" : isCorrect ? "correct" : i === chosen ? "wrong" : "dim";
          return (
            <button
              key={i}
              disabled={answered}
              onClick={() => {
                setChosen(i);
                onAnswer(i === q.correct_index, i);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 px-4 py-3 text-right text-[15px] font-semibold transition ${
                state === "idle"
                  ? "border-gray-200 bg-white hover:border-pink"
                  : state === "correct"
                    ? "border-emerald-500 bg-emerald-50"
                    : state === "wrong"
                      ? "border-pink bg-pink-soft"
                      : "border-gray-100 bg-white opacity-60"
              }`}
            >
              <span>{o}</span>
              {state === "correct" && <Check className="shrink-0 text-emerald-600" size={20} />}
              {state === "wrong" && <X className="shrink-0 text-pink" size={20} />}
            </button>
          );
        })}
      </div>
      {answered && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`mt-3 rounded-xl p-3 text-sm ${chosen === q.correct_index ? "bg-emerald-50 text-emerald-900" : "bg-pink-soft text-ink"}`}>
          <b>{chosen === q.correct_index ? "נכון! 🎉 " : "לא בדיוק. "}</b>
          {q.explanation_he}
        </motion.div>
      )}
    </div>
  );
}

type Stage = "intro" | "questions" | "assess" | "help" | "loading" | "done";

export function QuizCard({
  chapter,
  hasNext,
  readOnly,
  onComplete,
  onNeedHelp,
  onNextChapter,
}: {
  chapter: Chapter;
  hasNext: boolean;
  readOnly?: boolean;
  onComplete: () => Promise<void>;
  onNeedHelp: (chips: string[], freeText: string, wrong: WrongAnswer[]) => Promise<void>;
  onNextChapter: () => void;
}) {
  const questions = useMemo(() => chapter.quiz_questions.filter((q) => !q.is_remedial), [chapter.quiz_questions]);
  const [stage, setStage] = useState<Stage>(chapter.status === "completed" ? "done" : "intro");
  const [qi, setQi] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState<WrongAnswer[]>([]);
  const [chips, setChips] = useState<string[]>([]);
  const [freeText, setFreeText] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const allChips = useMemo(() => {
    const s = new Set<string>();
    chapter.quiz_questions.forEach((q) => q.concept_tag && s.add(q.concept_tag));
    chapter.vlogs.forEach((v) => v.key_term_he && s.add(v.key_term_he));
    return Array.from(s).slice(0, 10);
  }, [chapter]);

  const restart = () => {
    setQi(0);
    setScore(0);
    setWrong([]);
    setAnswered(false);
    setStage("questions");
  };

  const requestHelp = async () => {
    setStage("loading");
    setErr(null);
    try {
      await onNeedHelp(chips, freeText, wrong);
      setStage("help");
      setChips([]);
      setFreeText("");
    } catch (e) {
      setErr((e as Error).message || "לא הצלחנו לייצר חיזוק. נסו שוב.");
      setStage("help");
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-white p-5 lg:rounded-[28px] lg:shadow-card">
      <div className="mb-4 flex items-center gap-2">
        <span className="rounded-full bg-pink-soft px-3 py-1 text-xs font-bold text-pink">בוחן סוף פרק {chapter.chapter_index}</span>
        {stage === "questions" && (
          <span className="text-xs font-bold text-ink-soft" dir="ltr">
            {score}/{questions.length}
          </span>
        )}
      </div>

      {stage === "intro" && (
        <div className="my-auto text-center">
          <div className="mb-3 text-6xl">📝</div>
          <h2 className="font-display text-2xl font-extrabold">בואו נראה מה נשאר</h2>
          <p className="mt-2 text-ink-soft">{questions.length} שאלות קצרות על &quot;{chapter.title_he}&quot;</p>
          <button onClick={() => setStage("questions")} className="mt-6 rounded-xl bg-pink px-8 py-3 font-bold text-white shadow-glow">
            מתחילים
          </button>
        </div>
      )}

      {stage === "questions" && questions[qi] && (
        <div className="flex flex-1 flex-col">
          <QuestionBlock
            key={questions[qi].id}
            q={questions[qi]}
            index={qi}
            total={questions.length}
            onAnswer={(ok, chosen) => {
              setAnswered(true);
              if (ok) setScore((s) => s + 1);
              else
                setWrong((w) => [
                  ...w,
                  {
                    question_he: questions[qi].question_he,
                    chosen_he: questions[qi].options_he[chosen],
                    correct_he: questions[qi].options_he[questions[qi].correct_index],
                    concept_tag: questions[qi].concept_tag,
                  },
                ]);
            }}
          />
          {answered && (
            <button
              onClick={() => {
                setAnswered(false);
                if (qi + 1 < questions.length) setQi(qi + 1);
                else setStage("assess");
              }}
              className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-ink py-3 font-bold text-white"
            >
              {qi + 1 < questions.length ? "לשאלה הבאה" : "סיום הבוחן"} <ArrowLeft size={18} />
            </button>
          )}
        </div>
      )}

      {stage === "assess" && (
        <div className="my-auto text-center">
          <div className="font-display text-5xl font-black text-pink" dir="ltr">
            {score}/{questions.length}
          </div>
          <h2 className="mt-4 font-display text-2xl font-extrabold">תכל&apos;ס, איך הפרק הזה יושב לך עכשיו?</h2>
          <div className="mt-6 grid gap-3">
            <button
              onClick={async () => {
                await onComplete();
                setStage("done");
              }}
              className="rounded-xl bg-pink py-3.5 font-bold text-white shadow-glow"
            >
              הבנתי, ממשיכים 🚀
            </button>
            <button onClick={() => setStage("help")} className="rounded-xl border-2 border-cyan bg-cyan-soft py-3.5 font-bold">
              צריך חיזוק 💪
            </button>
          </div>
        </div>
      )}

      {(stage === "help" || stage === "loading") && (
        <div className="flex flex-1 flex-col">
          <h2 className="font-display text-xl font-extrabold">על מה נעשה חיזוק?</h2>
          <p className="mb-3 text-sm text-ink-soft">בחרו מושגים שלא ישבו טוב (אפשר כמה):</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {allChips.map((c) => {
              const on = chips.includes(c);
              return (
                <button
                  key={c}
                  onClick={() => setChips(on ? chips.filter((x) => x !== c) : [...chips, c])}
                  className={`rounded-full border-2 px-3 py-1.5 text-sm font-bold transition ${on ? "border-pink bg-pink text-white" : "border-gray-200 bg-white"}`}
                >
                  {c}
                </button>
              );
            })}
          </div>
          <textarea
            value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
            placeholder="רוצים לפרט? למשל: 'לא הבנתי מה ההבדל בין זמינות לייצוגיות'"
            rows={3}
            className="mb-3 w-full resize-none rounded-xl border border-gray-200 bg-canvas p-3 text-sm outline-none focus:border-pink"
          />
          {err && <p className="mb-2 rounded-xl bg-pink-soft p-2 text-sm font-semibold text-pink">{err}</p>}
          <button
            onClick={requestHelp}
            disabled={stage === "loading"}
            className="flex items-center justify-center gap-2 rounded-xl bg-ink py-3 font-bold text-white disabled:opacity-60"
          >
            {stage === "loading" ? (
              <>
                <Loader2 className="animate-spin" size={18} /> מכינים לכם חיזוק...
              </>
            ) : err ? (
              <>
                <RotateCcw size={16} /> נסה שוב
              </>
            ) : (
              "תנו לי חיזוק"
            )}
          </button>
          <p className="mt-3 text-center text-xs text-ink-soft">אחרי יצירת החיזוק — גללו למטה: הסבר פשוט, וולוג חדש ושאלת אימות.</p>
        </div>
      )}

      {stage === "done" && (
        <div className="my-auto text-center">
          <div className="mb-3 text-6xl">🎉</div>
          <h2 className="font-display text-2xl font-extrabold">הפרק הושלם!</h2>
          <p className="mt-2 text-ink-soft">{hasNext ? "הפרק הבא נפתח בשבילכם." : "סיימתם את כל המאמר. כל הכבוד!"}</p>
          <button onClick={onNextChapter} className="mt-6 rounded-xl bg-pink px-8 py-3 font-bold text-white shadow-glow">
            {hasNext ? "לפרק הבא ←" : "לדף סיכום הקורס"}
          </button>
          <button onClick={restart} className="mx-auto mt-3 flex items-center gap-1 text-sm font-semibold text-ink-soft">
            <RotateCcw size={14} /> לעשות שוב את הבוחן
          </button>
        </div>
      )}
    </div>
  );
}

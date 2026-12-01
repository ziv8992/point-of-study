"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, ChevronDown, ChevronUp, Download, Lightbulb, ListOrdered, Loader2 } from "lucide-react";
import confetti from "canvas-confetti";
import { useApp } from "./Providers";
import { TopNav } from "./TopNav";
import { ChapterMap } from "./ChapterMap";
import { StudyCompanion } from "./StudyCompanion";
import { VlogCard } from "./VlogCard";
import { QuizCard, type WrongAnswer } from "./QuizCard";
import { RemedyCard, VerifyCard } from "./RemedyCards";
import { QuoteModal } from "./QuoteModal";
import { Modal } from "./Modal";
import { ProfilePanel } from "./ProfilePanel";
import { addRemediation, completeChapter, setVlogFlag, shareCourse } from "@/lib/repo";
import { remediateAI } from "@/lib/ai";
import { demoRemediation } from "@/data/demoCourse";
import { downloadStudyGuide } from "@/lib/exportGuide";
import { parsePageRange } from "@shared/quoteVerify";
import type { Chapter, Course, GeneratedRemediation, QuizQuestion, RemediationCard, RemediateRequest, Vlog } from "@/lib/types";

type FeedItem =
  | { key: string; kind: "vlog"; vlog: Vlog }
  | { key: string; kind: "quiz" }
  | { key: string; kind: "remedy"; card: RemediationCard }
  | { key: string; kind: "verify"; q: QuizQuestion };

function buildFeed(ch: Chapter): FeedItem[] {
  const items: FeedItem[] = ch.vlogs.filter((v) => !v.is_remedial).map((v) => ({ key: v.id, kind: "vlog", vlog: v }));
  items.push({ key: `quiz-${ch.id}`, kind: "quiz" });
  const cards = ch.remediation_cards;
  const rv = ch.vlogs.filter((v) => v.is_remedial);
  const rq = ch.quiz_questions.filter((q) => q.is_remedial);
  const rounds = Math.max(cards.length, rv.length, rq.length);
  for (let k = 0; k < rounds; k++) {
    if (cards[k]) items.push({ key: cards[k].id, kind: "remedy", card: cards[k] });
    if (rv[k]) items.push({ key: rv[k].id, kind: "vlog", vlog: rv[k] });
    if (rq[k]) items.push({ key: rq[k].id, kind: "verify", q: rq[k] });
  }
  return items;
}

const celebrate = () => {
  const colors = ["#FF2D6F", "#25D7E0", "#A855F7", "#10B981", "#FFD166"];
  confetti({ particleCount: 140, spread: 80, origin: { y: 0.65 }, colors });
  setTimeout(() => confetti({ particleCount: 90, angle: 60, spread: 60, origin: { x: 0 }, colors }), 220);
  setTimeout(() => confetti({ particleCount: 90, angle: 120, spread: 60, origin: { x: 1 }, colors }), 400);
};

// In-memory variants for the read-only public share view (nothing is persisted).
function memComplete(c: Course, chId: string): Course {
  const n = structuredClone(c);
  const i = n.chapters.findIndex((x) => x.id === chId);
  n.chapters[i].status = "completed";
  if (n.chapters[i + 1]?.status === "locked") n.chapters[i + 1].status = "unlocked";
  return n;
}
function memRemediation(c: Course, chId: string, rem: GeneratedRemediation): Course {
  const n = structuredClone(c);
  const ch = n.chapters.find((x) => x.id === chId)!;
  const id = () => crypto.randomUUID();
  ch.remediation_cards.push({ id: id(), chapter_id: chId, ...rem.card, created_at: new Date().toISOString() });
  ch.vlogs.push({
    ...rem.vlog,
    id: id(),
    chapter_id: chId,
    order_index: ch.vlogs.length + 1,
    quote_verified: rem.vlog.quote_verified ?? false,
    source_paragraph: rem.vlog.source_paragraph ?? "",
    is_remedial: true,
    is_liked: false,
    is_saved: false,
  });
  ch.quiz_questions.push({ ...rem.question, id: id(), chapter_id: chId, is_remedial: true });
  return n;
}

export function CoursePlayer({ initialCourse, readOnly = false }: { initialCourse: Course; readOnly?: boolean }) {
  const router = useRouter();
  const { user, toast } = useApp();
  const [course, setCourse] = useState<Course>(initialCourse);
  const firstOpen = course.chapters.find((c) => c.status === "unlocked") ?? course.chapters[course.chapters.length - 1];
  const [chapterId, setChapterId] = useState(firstOpen.id);
  const chapter = course.chapters.find((c) => c.id === chapterId) ?? course.chapters[0];
  const chapterIdx = course.chapters.findIndex((c) => c.id === chapter.id);
  const feed = useMemo(() => buildFeed(chapter), [chapter]);
  const [active, setActive] = useState(0);
  const [quoteVlog, setQuoteVlog] = useState<Vlog | null>(null);
  const [confused, setConfused] = useState<{ vlog: Vlog; diagnosis?: string; text: string; loading: boolean } | null>(null);
  const [drawer, setDrawer] = useState<null | "map" | "study">(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pendingScroll = useRef<string | null>(null);
  const activeRef = useRef(0);
  activeRef.current = active;
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setIsDesktop(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const currentVlog = feed[active]?.kind === "vlog" ? (feed[active] as { vlog: Vlog }).vlog : chapter.vlogs[0] ?? null;

  // active item tracking
  useEffect(() => {
    const root = feedRef.current;
    if (!root) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting && e.intersectionRatio > 0.6) {
            const i = Number((e.target as HTMLElement).dataset.idx);
            if (!Number.isNaN(i)) setActive(i);
          }
        }
      },
      { root, threshold: [0.6, 0.9] },
    );
    itemRefs.current.forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, [feed, isDesktop]);

  // reset to top on chapter change
  useEffect(() => {
    setActive(0);
    feedRef.current?.scrollTo({ top: 0 });
  }, [chapterId]);

  // scroll to freshly added remediation items
  useEffect(() => {
    if (!pendingScroll.current) return;
    const i = feed.findIndex((f) => f.key === pendingScroll.current);
    pendingScroll.current = null;
    if (i >= 0) setTimeout(() => itemRefs.current[i]?.scrollIntoView({ behavior: "smooth" }), 150);
  }, [feed]);

  const go = useCallback(
    (delta: number) => {
      const i = Math.max(0, Math.min(feed.length - 1, activeRef.current + delta));
      itemRefs.current[i]?.scrollIntoView({ behavior: "smooth" });
    },
    [feed.length],
  );

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea")) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [go]);

  // ---------- actions ----------
  const flag = async (v: Vlog, f: "is_liked" | "is_saved", val: boolean) => {
    const optimistic = structuredClone(course);
    optimistic.chapters.forEach((ch) => ch.vlogs.forEach((x) => x.id === v.id && (x[f] = val)));
    setCourse(optimistic);
    if (f === "is_saved") toast(val ? "נשמר לסיכום הקורס 🔖" : "הוסר מהשמורים");
    if (readOnly) return;
    try {
      await setVlogFlag(user, course, v.id, f, val);
    } catch {
      /* keep optimistic */
    }
  };

  const share = async () => {
    try {
      let url = `${window.location.origin}/share/${course.id}`;
      if (!readOnly && user) {
        const r = await shareCourse(user, course.id);
        if (!r.ok) return toast("שיתוף זמין רק כשהאתר מחובר ל-Supabase", "err");
        url = r.url;
      }
      if (navigator.share) await navigator.share({ title: "Point of Study", text: "POV: הבנת את המאמר", url }).catch(() => {});
      else await navigator.clipboard.writeText(url);
      toast("הקישור הועתק! 🔗");
    } catch {
      toast("השיתוף נכשל", "err");
    }
  };

  const complete = async (chId: string) => {
    celebrate();
    const next = readOnly ? memComplete(course, chId) : await completeChapter(user, course, chId);
    setCourse(next);
    toast("הפרק הושלם! הפרק הבא נפתח 🔓");
  };

  const chapterPages = (ch: Chapter) => {
    const nums = parsePageRange(ch.page_range, course.pages_text);
    return course.pages_text.filter((p) => nums.includes(p.page));
  };

  const needHelp = async (chips: string[], freeText: string, wrong: WrongAnswer[]) => {
    let rem: GeneratedRemediation;
    if (course.is_demo) {
      await new Promise((r) => setTimeout(r, 900));
      rem = demoRemediation(chapter.chapter_index);
    } else {
      if (readOnly || !user) throw new Error("התחברו כדי לקבל חיזוק מותאם אישית.");
      const req: RemediateRequest = {
        mode: "chapter",
        chapter: {
          chapter_index: chapter.chapter_index,
          chapter_type: chapter.chapter_type,
          title_he: chapter.title_he,
          summary_he: chapter.summary_he,
          cheat_sheet: chapter.cheat_sheet,
          page_range: chapter.page_range,
        },
        concept_chips: chips,
        free_text: freeText,
        wrong_answers: wrong,
        used_characters: chapter.vlogs.map((v) => v.character_id),
        pages_text: chapterPages(chapter),
      };
      rem = await remediateAI(req);
    }
    if (readOnly) {
      const next = memRemediation(course, chapter.id, rem);
      const ch = next.chapters.find((c) => c.id === chapter.id)!;
      pendingScroll.current = ch.remediation_cards[ch.remediation_cards.length - 1].id;
      setCourse(next);
      return;
    }
    const r = await addRemediation(user, course, chapter.id, rem);
    pendingScroll.current = r.cardId ?? null;
    setCourse(r.course);
  };

  const openConfused = async (v: Vlog) => {
    const term = course.glossary_terms.find((g) => g.term_he === v.key_term_he || (v.key_term_en && g.term_en.toLowerCase() === v.key_term_en.toLowerCase()));
    const local =
      `${v.key_term_he}${term ? ` — ${term.definition_he}` : ""} ` +
      `במילים פשוטות: ${chapter.cheat_sheet[0] ?? chapter.summary_he} ` +
      `נסו לחשוב על הסיפור של ${v.pov_title.replace(/^POV:\s*/, "")} — שם בדיוק רואים את זה קורה.`;
    setConfused({ vlog: v, text: local, loading: !course.is_demo && !readOnly && !!user });
    if (course.is_demo || readOnly || !user) return;
    try {
      const r = await remediateAI({
        mode: "concept",
        chapter: {
          chapter_index: chapter.chapter_index,
          chapter_type: chapter.chapter_type,
          title_he: chapter.title_he,
          summary_he: chapter.summary_he,
          cheat_sheet: chapter.cheat_sheet,
          page_range: chapter.page_range,
        },
        concept_chips: [v.key_term_he],
        free_text: `לא הבנתי את הוולוג "${v.pov_title}"`,
        wrong_answers: [],
        used_characters: [v.character_id],
        pages_text: chapterPages(chapter),
      });
      setConfused((c) => (c && c.vlog.id === v.id ? { ...c, diagnosis: r.card.diagnosis_he, text: r.card.simple_explanation_he, loading: false } : c));
    } catch {
      setConfused((c) => (c ? { ...c, loading: false } : c));
    }
  };

  const goNextChapter = () => {
    const next = course.chapters[chapterIdx + 1];
    if (next && next.status !== "locked") setChapterId(next.id);
    else if (!next) {
      if (readOnly) toast("סיימתם! הצטרפו ל-Point of Study כדי להעלות מאמר משלכם 🎓");
      else router.push(`/course/${course.id}/summary`);
    }
  };

  // ---------- render ----------
  const feedEl = (
    <div ref={feedRef} className="snap-feed h-full w-full overflow-y-scroll">
      {feed.map((item, i) => (
        <div
          key={item.key}
          data-idx={i}
          ref={(el) => {
            itemRefs.current[i] = el;
          }}
          className="snap-item flex h-full w-full items-center justify-center lg:py-3"
        >
          <div className="relative h-full w-full lg:aspect-[9/16] lg:h-full lg:w-auto lg:max-w-full">
            {item.kind === "vlog" && (
              <VlogCard
                vlog={item.vlog}
                active={i === active && !quoteVlog && !confused && !drawer && !profileOpen}
                onEnded={() => setTimeout(() => activeRef.current === i && go(1), 1200)}
                onLike={(val) => flag(item.vlog, "is_liked", val)}
                onSave={(val) => flag(item.vlog, "is_saved", val)}
                onShare={share}
                onConfused={() => openConfused(item.vlog)}
                onQuote={() => setQuoteVlog(item.vlog)}
              />
            )}
            {item.kind === "quiz" && (
              <QuizCard
                key={chapter.id}
                chapter={chapter}
                hasNext={chapterIdx < course.chapters.length - 1}
                readOnly={readOnly}
                onComplete={() => complete(chapter.id)}
                onNeedHelp={needHelp}
                onNextChapter={goNextChapter}
              />
            )}
            {item.kind === "remedy" && <RemedyCard card={item.card} />}
            {item.kind === "verify" && (
              <VerifyCard
                q={item.q}
                onCorrect={() => {
                  if (chapter.status !== "completed") complete(chapter.id);
                  else celebrate();
                }}
                onWrong={() => toast("כמעט! קראו את ההסבר ונסו שוב 💪", "err")}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas">
      <div className="hidden lg:block">
        <TopNav
          onProfile={readOnly ? undefined : () => setProfileOpen(true)}
          onExport={() => downloadStudyGuide(course)}
          extra={
            readOnly ? (
              <Link href="/" className="rounded-full bg-pink px-4 py-2 text-sm font-bold text-white">
                הצטרפו בחינם
              </Link>
            ) : (
              <Link href={`/course/${course.id}/summary`} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-canvas">
                <BookOpen size={18} /> סיכום קורס
              </Link>
            )
          }
        />
      </div>

      {/* Desktop 3-column workspace (RTL: first column renders on the right) */}
      <div className="mx-auto hidden min-h-0 w-full max-w-[1500px] flex-1 gap-6 px-6 lg:grid lg:grid-cols-[290px_1fr_340px]">
        <aside className="no-scrollbar min-h-0 overflow-y-auto py-5">
          <div className="mb-4 rounded-3xl bg-white p-4 shadow-card">
            <div className="text-xs font-bold text-ink-soft">{course.is_demo ? "מאמר לדוגמה" : readOnly ? "קורס משותף" : "הקורס שלך"}</div>
            <div className="line-clamp-3 font-display font-bold leading-snug" dir="auto">
              {course.title}
            </div>
          </div>
          <ChapterMap course={course} activeId={chapter.id} onSelect={setChapterId} />
        </aside>
        <section className="relative flex min-h-0 items-center justify-center">
          <div className="h-full w-full">{isDesktop === true && feedEl}</div>
          <div className="absolute left-0 top-1/2 flex -translate-y-1/2 flex-col gap-2">
            <button onClick={() => go(-1)} disabled={active === 0} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-card disabled:opacity-40" aria-label="הקודם">
              <ChevronUp />
            </button>
            <span className="text-center text-xs font-bold text-ink-soft" dir="ltr">
              {active + 1}/{feed.length}
            </span>
            <button onClick={() => go(1)} disabled={active >= feed.length - 1} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-card disabled:opacity-40" aria-label="הבא">
              <ChevronDown />
            </button>
          </div>
        </section>
        <aside className="no-scrollbar min-h-0 overflow-y-auto py-5">
          <StudyCompanion course={course} chapter={chapter} currentVlog={currentVlog} onQuote={setQuoteVlog} />
        </aside>
      </div>

      {/* Mobile full-screen feed */}
      <div className="relative h-dvh w-full lg:hidden">
        {isDesktop === false && feedEl}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 p-3 pt-[max(12px,env(safe-area-inset-top))]">
          <Link href={readOnly ? "/" : "/dashboard"} className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full bg-black/40 text-white backdrop-blur" aria-label="חזרה">
            <ArrowRight size={20} />
          </Link>
          <div className="flex gap-2">
            <button onClick={() => setDrawer("map")} className="pointer-events-auto flex items-center gap-1 rounded-full bg-black/40 px-3 py-2 text-xs font-bold text-white backdrop-blur">
              <ListOrdered size={16} /> פרק {chapter.chapter_index}/5
            </button>
            <button onClick={() => setDrawer("study")} className="pointer-events-auto flex items-center gap-1 rounded-full bg-pink px-3 py-2 text-xs font-bold text-white">
              <Lightbulb size={16} /> שליף
            </button>
          </div>
        </div>
      </div>

      <Modal open={drawer !== null} onClose={() => setDrawer(null)} wide title={drawer === "map" ? "מפת פרקים" : "שליף ומילון"}>
        <div className="mb-3 grid grid-cols-2 rounded-full bg-canvas p-1">
          {(["map", "study"] as const).map((t) => (
            <button key={t} onClick={() => setDrawer(t)} className={`rounded-full py-2 text-sm font-bold ${drawer === t ? "bg-white shadow" : "text-ink-soft"}`}>
              {t === "map" ? "פרקים" : "שליף, מילון וציטוט"}
            </button>
          ))}
        </div>
        {drawer === "map" ? (
          <>
            <ChapterMap
              course={course}
              activeId={chapter.id}
              onSelect={(id) => {
                setChapterId(id);
                setDrawer(null);
              }}
            />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={() => downloadStudyGuide(course)} className="flex items-center justify-center gap-1.5 rounded-xl bg-canvas py-2.5 text-sm font-bold">
                <Download size={16} /> ייצוא קורס
              </button>
              {!readOnly && (
                <Link href={`/course/${course.id}/summary`} className="flex items-center justify-center gap-1.5 rounded-xl bg-canvas py-2.5 text-sm font-bold">
                  <BookOpen size={16} /> סיכום קורס
                </Link>
              )}
            </div>
          </>
        ) : (
          <StudyCompanion
            course={course}
            chapter={chapter}
            currentVlog={currentVlog}
            onQuote={(v) => {
              setDrawer(null);
              setQuoteVlog(v);
            }}
          />
        )}
      </Modal>

      <QuoteModal vlog={quoteVlog} onClose={() => setQuoteVlog(null)} />

      <Modal open={!!confused} onClose={() => setConfused(null)} title="הסבר פשוט שסוגר את הפינה 💡">
        {confused && (
          <div>
            <div className="mb-3 inline-block rounded-full bg-pink-soft px-3 py-1 text-sm font-bold text-pink">
              {confused.vlog.key_term_he} {confused.vlog.key_term_en && <bdi dir="ltr">({confused.vlog.key_term_en})</bdi>}
            </div>
            {confused.diagnosis && <p className="mb-2 font-semibold">🩺 {confused.diagnosis}</p>}
            <p className="leading-relaxed">{confused.text}</p>
            {confused.loading && (
              <p className="mt-3 flex items-center gap-2 text-sm text-ink-soft">
                <Loader2 size={16} className="animate-spin" /> מכינים הסבר מותאם עוד יותר...
              </p>
            )}
            <button
              onClick={() => {
                setConfused(null);
                const qi = feed.findIndex((f) => f.kind === "quiz");
                if (qi >= 0) itemRefs.current[qi]?.scrollIntoView({ behavior: "smooth" });
              }}
              className="mt-5 w-full rounded-xl bg-ink py-3 font-bold text-white"
            >
              לבוחן ולחיזוק מלא בסוף הפרק
            </button>
          </div>
        )}
      </Modal>
      {!readOnly && <ProfilePanel open={profileOpen} onClose={() => setProfileOpen(false)} />}
    </div>
  );
}

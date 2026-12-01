"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { BadgeCheck, Bookmark, Download, Heart, Loader2, Play, Share2 } from "lucide-react";
import { useApp } from "@/components/Providers";
import { TopNav } from "@/components/TopNav";
import { ProfilePanel } from "@/components/ProfilePanel";
import { getCourse, shareCourse } from "@/lib/repo";
import { downloadStudyGuide } from "@/lib/exportGuide";
import { CHAPTER_META, CHARACTERS } from "@/lib/characters";
import type { Course } from "@/lib/types";

export default function SummaryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading, toast } = useApp();
  const [course, setCourse] = useState<Course | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) return router.replace("/");
    getCourse(user, id).then((c) => (c ? setCourse(c) : router.replace("/dashboard")));
  }, [id, user, loading, router]);

  if (!course)
    return (
      <div className="grid h-dvh place-items-center">
        <Loader2 className="animate-spin text-pink" size={36} />
      </div>
    );

  const done = course.chapters.filter((c) => c.status === "completed").length;
  const vlogs = course.chapters.flatMap((c) => c.vlogs);
  const saved = vlogs.filter((v) => v.is_saved);
  const liked = vlogs.filter((v) => v.is_liked).length;

  return (
    <div className="min-h-dvh">
      <TopNav onProfile={() => setProfileOpen(true)} onExport={() => downloadStudyGuide(course)} />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6 rounded-3xl bg-gradient-to-l from-pink to-cyan p-6 text-white shadow-glow">
          <div className="text-sm font-bold opacity-90">דף סיכום קורס</div>
          <h1 className="font-display text-2xl font-black leading-tight md:text-3xl" dir="auto">
            {course.title}
          </h1>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              { n: `${done}/${course.chapters.length}`, l: "פרקים הושלמו" },
              { n: liked, l: "לייקים" },
              { n: saved.length, l: "וולוגים שמורים" },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl bg-white/20 p-3 backdrop-blur">
                <div className="font-display text-2xl font-black" dir="ltr">
                  {s.n}
                </div>
                <div className="text-xs font-semibold">{s.l}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/course/${course.id}`} className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 font-bold text-ink">
              <Play size={16} /> חזרה לפיד
            </Link>
            <button onClick={() => downloadStudyGuide(course)} className="flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 font-bold text-white">
              <Download size={16} /> ייצוא קורס (מדריך להדפסה)
            </button>
            <button
              onClick={async () => {
                if (!user) return;
                const r = await shareCourse(user, course.id).catch(() => null);
                if (!r?.ok) return toast("שיתוף זמין רק עם Supabase", "err");
                await navigator.clipboard.writeText(r.url).catch(() => {});
                toast("הקישור הועתק! 🔗");
              }}
              className="flex items-center gap-1.5 rounded-xl bg-white/25 px-4 py-2 font-bold text-white"
            >
              <Share2 size={16} /> שיתוף
            </button>
          </div>
        </div>

        {saved.length > 0 && (
          <section className="mb-6 rounded-3xl bg-white p-5 shadow-card">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-extrabold">
              <Bookmark size={18} className="text-cyan" /> שמרתם לחזרה
            </h2>
            <ul className="space-y-2">
              {saved.map((v) => (
                <li key={v.id} className="flex items-center gap-2 text-sm">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHARACTERS[v.character_id].color }} />
                  <b>{v.pov_title}</b> · {v.key_term_he}
                  {v.is_liked && <Heart size={14} className="fill-pink text-pink" />}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="space-y-4">
          {course.chapters.map((ch) => (
            <section key={ch.id} className="rounded-3xl bg-white p-5 shadow-card">
              <div className="mb-1 flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-extrabold">
                  {CHAPTER_META[ch.chapter_type]?.emoji} פרק {ch.chapter_index}: {ch.title_he}
                </h2>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${ch.status === "completed" ? "bg-emerald-100 text-emerald-700" : "bg-canvas text-ink-soft"}`}>
                  {ch.status === "completed" ? "✓ הושלם" : ch.status === "locked" ? "נעול" : "בתהליך"}
                </span>
              </div>
              <p className="mb-3 text-sm text-ink-soft">{ch.summary_he}</p>
              <ul className="mb-3 space-y-1">
                {ch.cheat_sheet.map((b, i) => (
                  <li key={i} className="flex gap-2 text-sm">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pink" />
                    {b}
                  </li>
                ))}
              </ul>
              {ch.vlogs.filter((v) => v.quote_en).slice(0, 2).map((v) => (
                <blockquote key={v.id} dir="ltr" className="mb-2 rounded-xl border-l-4 border-cyan bg-canvas p-2.5 text-left text-sm italic">
                  “{v.quote_en}” <span className="not-italic text-ink-soft">— p. {v.quote_page}</span>
                  {v.quote_verified && <BadgeCheck size={14} className="ml-1 inline text-emerald-600" />}
                </blockquote>
              ))}
            </section>
          ))}
        </div>

        <section className="mt-6 rounded-3xl bg-white p-5 shadow-card">
          <h2 className="mb-3 font-display text-lg font-extrabold">📖 מילון מושגים</h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            {course.glossary_terms.map((t) => (
              <div key={t.id} className="rounded-xl bg-canvas p-3">
                <dt className="font-bold">
                  {t.term_he} {t.term_en && <bdi dir="ltr" className="text-ink-soft">({t.term_en})</bdi>}
                </dt>
                <dd className="text-sm text-ink-soft">{t.definition_he}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <ProfilePanel open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}

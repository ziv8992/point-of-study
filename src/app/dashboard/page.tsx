"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, PlayCircle, Sparkles } from "lucide-react";
import { TopNav } from "@/components/TopNav";
import { useApp } from "@/components/Providers";
import { UploadDropzone } from "@/components/UploadDropzone";
import { ProcessingFlow } from "@/components/ProcessingFlow";
import { HistoryList } from "@/components/HistoryList";
import { ProfilePanel } from "@/components/ProfilePanel";
import { Onboarding } from "@/components/Onboarding";
import { Modal } from "@/components/Modal";
import { deleteCourse, listCourses, shareCourse } from "@/lib/repo";
import { CHARACTERS } from "@/lib/characters";
import { SmartImage } from "@/components/SmartImage";
import type { CourseSummary } from "@/lib/types";

export default function Dashboard() {
  const router = useRouter();
  const { user, profile, loading, toast, patchProfile } = useApp();
  const [courses, setCourses] = useState<CourseSummary[] | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState<CourseSummary | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/");
  }, [loading, user, router]);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setCourses(await listCourses(user));
    } catch {
      toast("לא הצלחנו לטעון את ההיסטוריה", "err");
      setCourses([]);
    }
  }, [user, toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function share(c: CourseSummary) {
    if (!user) return;
    try {
      const { url, ok } = await shareCourse(user, c.id);
      if (!ok) return toast("שיתוף זמין רק כשהאתר מחובר ל-Supabase (קורס מקומי)", "err");
      await navigator.clipboard.writeText(url).catch(() => {});
      toast("הקישור הועתק! 🔗");
      load();
    } catch {
      toast("השיתוף נכשל", "err");
    }
  }

  async function del(c: CourseSummary) {
    if (!user) return;
    try {
      await deleteCourse(user, c.id);
      toast(c.is_demo ? "ההתקדמות במאמר לדוגמה אופסה" : "הקורס נמחק");
      load();
    } catch {
      toast("המחיקה נכשלה", "err");
    }
    setConfirmDel(null);
  }

  if (loading || !user) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader2 className="animate-spin text-pink" size={36} />
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      <TopNav onProfile={() => setProfileOpen(true)} />
      <main className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <div>
            <h1 className="font-display text-3xl font-black">היי{user.isGuest ? "" : ","} מה לומדים היום? 👋</h1>
            <p className="text-ink-soft">מעלים מאמר — ותוך כמה דקות יש לכם פיד שלם.</p>
          </div>
          <UploadDropzone onFile={setFile} onError={(m) => toast(m, "err")} />

          <Link
            href="/course/demo"
            className="group flex items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-l from-ink to-[#1f2a44] p-5 text-white shadow-card"
          >
            <div className="flex -space-x-4 space-x-reverse">
              {Object.values(CHARACTERS).map((c) => (
                <div key={c.id} className="h-14 w-14 overflow-hidden rounded-2xl border-2 border-white/80" style={{ background: c.color }}>
                  <SmartImage srcs={[`/characters/${c.id}/face.jpg`, c.portraitUrl]} alt={c.name} className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-cyan px-2 py-0.5 text-xs font-bold text-ink">
                <Sparkles size={12} /> מאמר לדוגמה · עובד גם בלי אינטרנט
              </div>
              <div className="truncate font-display text-lg font-bold">Tversky &amp; Kahneman (1974) — היוריסטיקות והטיות</div>
              <div className="text-sm text-white/70">5 פרקים · 12 וולוגים · בחנים ומילון מושגים</div>
            </div>
            <PlayCircle className="shrink-0 text-pink transition group-hover:scale-110" size={44} />
          </Link>
        </div>

        <aside id="history" className="min-w-0 scroll-mt-24">
          <h2 className="mb-3 font-display text-xl font-extrabold">היסטוריה</h2>
          {courses ? (
            <HistoryList courses={courses} onShare={share} onDelete={setConfirmDel} />
          ) : (
            <Loader2 className="animate-spin text-pink" />
          )}
        </aside>
      </main>

      {file && (
        <ProcessingFlow
          file={file}
          onCancel={() => setFile(null)}
          onDone={(id) => {
            setFile(null);
            router.push(`/course/${id}`);
          }}
        />
      )}
      <ProfilePanel open={profileOpen} onClose={() => setProfileOpen(false)} />
      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title={confirmDel?.is_demo ? "לאפס את המאמר לדוגמה?" : "למחוק את הקורס?"}>
        <p className="mb-4 text-ink-soft">{confirmDel?.is_demo ? "כל ההתקדמות, הלייקים והחיזוקים יאופסו." : "הפעולה לא ניתנת לביטול."}</p>
        <div className="flex gap-2">
          <button onClick={() => confirmDel && del(confirmDel)} className="flex-1 rounded-xl bg-pink py-2.5 font-bold text-white">
            {confirmDel?.is_demo ? "איפוס" : "מחיקה"}
          </button>
          <button onClick={() => setConfirmDel(null)} className="flex-1 rounded-xl bg-canvas py-2.5 font-bold">
            ביטול
          </button>
        </div>
      </Modal>
      {profile && !profile.onboarding_seen && <Onboarding onDone={() => patchProfile({ onboarding_seen: true })} />}
    </div>
  );
}

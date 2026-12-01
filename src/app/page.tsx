"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { BookOpenCheck, Loader2, Quote, Sparkles, UserRound, Video } from "lucide-react";
import { Logo } from "@/components/Logo";
import { useApp } from "@/components/Providers";
import { signIn, signInAsGuest, signUp, validateCredentials } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";
import { CHARACTERS } from "@/lib/characters";
import { SmartImage } from "@/components/SmartImage";

export default function Landing() {
  const router = useRouter();
  const { user, loading, refresh } = useApp();
  const [tab, setTab] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"form" | "guest" | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validateCredentials(email, password);
    if (v) return setError(v);
    setBusy("form");
    setError(null);
    try {
      if (tab === "signup") await signUp(email, password);
      else await signIn(email, password);
      await refresh();
      router.push("/dashboard");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function guest() {
    setBusy("guest");
    setError(null);
    try {
      await signInAsGuest();
      await refresh();
      router.push("/dashboard");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="min-h-dvh bg-gradient-to-b from-white via-white to-canvas">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <a href="#auth" className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white">
          התחילו בחינם
        </a>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-6 lg:grid-cols-2 lg:pt-14">
        <div>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <span className="inline-flex items-center gap-2 rounded-full bg-pink-soft px-3 py-1 text-sm font-semibold text-pink">
              <Sparkles size={16} /> למידה בפורמט שאתם כבר גוללים
            </span>
            <h1 className="mt-5 font-display text-5xl font-black leading-[1.05] md:text-6xl">
              <span dir="ltr" className="inline-block">POV:</span>{" "}
              <span className="bg-gradient-to-l from-pink to-cyan bg-clip-text text-transparent">הבנת את המאמר</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-soft">
              מעלים מאמר אקדמי (באנגלית או בעברית) ומקבלים פיד וולוגים קצרים בעברית — עם 4 סטודנטים, כתוביות קריוקי,
              ציטוטים מאומתים מהמקור ובחנים בסוף כל פרק.
            </p>
          </motion.div>
          <div className="mt-8 grid max-w-xl grid-cols-3 gap-3">
            {[
              { icon: Video, t: "וולוגים של 30–60 שניות" },
              { icon: Quote, t: "ציטוט מילה במילה + עמוד" },
              { icon: BookOpenCheck, t: "בחנים וחיזוק אישי" },
            ].map(({ icon: I, t }) => (
              <div key={t} className="rounded-2xl bg-white p-3 text-center text-sm font-semibold shadow-card">
                <I className="mx-auto mb-1.5 text-pink" size={22} />
                {t}
              </div>
            ))}
          </div>
          <div className="mt-8 flex items-center gap-3">
            <div className="flex -space-x-3 space-x-reverse">
              {Object.values(CHARACTERS).map((c) => (
                <div key={c.id} className="h-11 w-11 overflow-hidden rounded-full border-2 border-white shadow" style={{ background: c.color }}>
                  <SmartImage srcs={[`/characters/${c.id}/face.jpg`, c.portraitUrl]} alt={c.name} className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
            <p className="text-sm text-ink-soft">נועה, מאיה, איתי ועומר כבר מחכים להסביר לכם.</p>
          </div>
        </div>

        <motion.div
          id="auth"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mx-auto w-full max-w-md rounded-3xl bg-white p-6 shadow-card"
        >
          <div className="mb-5 grid grid-cols-2 rounded-full bg-canvas p-1">
            {(["signup", "login"] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setError(null);
                }}
                className={`rounded-full py-2.5 text-sm font-bold transition ${tab === t ? "bg-white text-ink shadow" : "text-ink-soft"}`}
              >
                {t === "signup" ? "הרשמה" : "התחברות"}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="space-y-3" noValidate>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">אימייל</span>
              <input
                type="email"
                dir="ltr"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-canvas px-4 py-3 text-right outline-none focus:border-pink"
                placeholder="you@post.ac.il"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">סיסמה (לפחות 6 תווים)</span>
              <input
                type="password"
                dir="ltr"
                autoComplete={tab === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-canvas px-4 py-3 text-right outline-none focus:border-pink"
                placeholder="••••••"
              />
            </label>
            {error && <p className="rounded-xl bg-pink-soft px-3 py-2 text-sm font-semibold text-pink">{error}</p>}
            <button
              disabled={!!busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-pink py-3 font-bold text-white shadow-glow transition hover:brightness-105 disabled:opacity-60"
            >
              {busy === "form" && <Loader2 className="animate-spin" size={18} />}
              {tab === "signup" ? "יצירת חשבון" : "כניסה"}
            </button>
          </form>
          <div className="my-4 flex items-center gap-3 text-xs text-ink-soft">
            <div className="h-px flex-1 bg-gray-200" /> או <div className="h-px flex-1 bg-gray-200" />
          </div>
          <button
            onClick={guest}
            disabled={!!busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-cyan bg-cyan-soft py-3 font-bold text-ink transition hover:bg-cyan/20 disabled:opacity-60"
          >
            {busy === "guest" ? <Loader2 className="animate-spin" size={18} /> : <UserRound size={18} />}
            כניסה מהירה כאורח (ללא הרשמה)
          </button>
          <p className="mt-4 text-center text-xs text-ink-soft">
            בלי כרטיס אשראי, בלי אימות מייל. {!isSupabaseConfigured && "מצב מקומי: הנתונים נשמרים בדפדפן."}
          </p>
        </motion.div>
      </section>
    </main>
  );
}

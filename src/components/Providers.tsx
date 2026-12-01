"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getProfile, getUser, updateProfile, type SessionUser } from "@/lib/session";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import type { Profile } from "@/lib/types";

interface Ctx {
  user: SessionUser | null;
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  patchProfile: (p: Partial<Pick<Profile, "playback_speed" | "onboarding_seen">>) => Promise<void>;
  toast: (msg: string, kind?: "ok" | "err") => void;
  audioUnlocked: boolean;
  setAudioUnlocked: (v: boolean) => void;
  muted: boolean;
  setMuted: (v: boolean) => void;
}

const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
};

export function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: "ok" | "err" }[]>([]);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [muted, setMuted] = useState(false);
  const tid = useRef(0);

  const refresh = useCallback(async () => {
    try {
      const u = await getUser();
      setUser(u);
      setProfile(u ? await getProfile(u) : null);
    } catch {
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    if (!isSupabaseConfigured) return;
    const { data } = getSupabase().auth.onAuthStateChange((evt) => {
      if (evt === "SIGNED_IN" || evt === "SIGNED_OUT") refresh();
    });
    return () => data.subscription.unsubscribe();
  }, [refresh]);

  const patchProfile = useCallback<Ctx["patchProfile"]>(
    async (p) => {
      if (!user) return;
      setProfile((prev) => (prev ? { ...prev, ...p } : prev));
      try {
        await updateProfile(user, p);
      } catch {
        /* optimistic; ignore */
      }
    },
    [user],
  );

  const toast = useCallback((msg: string, kind: "ok" | "err" = "ok") => {
    const id = ++tid.current;
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  return (
    <AppCtx.Provider
      value={{ user, profile, loading, refresh, patchProfile, toast, audioUnlocked, setAudioUnlocked, muted, setMuted }}
    >
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10 }}
              className={`pointer-events-auto rounded-full px-5 py-3 text-sm font-semibold text-white shadow-card ${
                t.kind === "ok" ? "bg-ink" : "bg-pink"
              }`}
              role="status"
            >
              {t.msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AppCtx.Provider>
  );
}

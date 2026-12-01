"use client";
// Auth + profile, backed by Supabase Auth when configured, or by browser storage in local mode.

import { getSupabase, isSupabaseConfigured } from "./supabase";
import type { Profile } from "./types";

export interface SessionUser {
  id: string;
  email: string | null;
  isGuest: boolean;
}

const LS_USERS = "pos:users";
const LS_SESSION = "pos:session";
const LS_PROFILE = (id: string) => `pos:profile:${id}`;

const ls = {
  get<T>(k: string, fallback: T): T {
    try {
      const v = localStorage.getItem(k);
      return v ? (JSON.parse(v) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* storage full / blocked */
    }
  },
  del(k: string) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};
export { ls };

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Hebrew-friendly error messages. */
export function heAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login") || m.includes("invalid credentials")) return "אימייל או סיסמה לא נכונים.";
  if (m.includes("already registered") || m.includes("already exists")) return "המשתמש כבר קיים — נסו להתחבר.";
  if (m.includes("password")) return "הסיסמה צריכה להכיל לפחות 6 תווים.";
  if (m.includes("email")) return "כתובת האימייל לא תקינה.";
  if (m.includes("anonymous")) return "כניסת אורח לא מופעלת בפרויקט Supabase (Authentication → Anonymous sign-ins).";
  if (m.includes("fetch") || m.includes("network")) return "אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.";
  return "משהו השתבש. נסו שוב.";
}

export function validateCredentials(email: string, password: string): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "כתובת אימייל לא תקינה.";
  if (password.length < 6) return "הסיסמה צריכה להכיל לפחות 6 תווים.";
  return null;
}

export async function getUser(): Promise<SessionUser | null> {
  if (isSupabaseConfigured) {
    const { data } = await getSupabase().auth.getSession();
    const u = data.session?.user;
    return u ? { id: u.id, email: u.email ?? null, isGuest: !!u.is_anonymous } : null;
  }
  return ls.get<SessionUser | null>(LS_SESSION, null);
}

export async function signUp(email: string, password: string): Promise<SessionUser> {
  const err = validateCredentials(email, password);
  if (err) throw new Error(err);
  if (isSupabaseConfigured) {
    const { data, error } = await getSupabase().auth.signUp({ email: email.trim(), password });
    if (error) throw new Error(heAuthError(error.message));
    if (!data.session) {
      // Email confirmation is enabled in the project — try a direct sign-in.
      const r = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
      if (r.error) throw new Error("נא לכבות אימות אימייל ב-Supabase (Auth → Email → Confirm email).");
    }
    return (await getUser())!;
  }
  const users = ls.get<Record<string, { id: string; hash: string }>>(LS_USERS, {});
  const key = email.trim().toLowerCase();
  if (users[key]) throw new Error("המשתמש כבר קיים — נסו להתחבר.");
  const id = crypto.randomUUID();
  users[key] = { id, hash: await sha256(key + ":" + password) };
  ls.set(LS_USERS, users);
  const u = { id, email: key, isGuest: false };
  ls.set(LS_SESSION, u);
  return u;
}

export async function signIn(email: string, password: string): Promise<SessionUser> {
  const err = validateCredentials(email, password);
  if (err) throw new Error(err);
  if (isSupabaseConfigured) {
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(heAuthError(error.message));
    return (await getUser())!;
  }
  const users = ls.get<Record<string, { id: string; hash: string }>>(LS_USERS, {});
  const key = email.trim().toLowerCase();
  const rec = users[key];
  if (!rec || rec.hash !== (await sha256(key + ":" + password))) throw new Error("אימייל או סיסמה לא נכונים.");
  const u = { id: rec.id, email: key, isGuest: false };
  ls.set(LS_SESSION, u);
  return u;
}

export async function signInAsGuest(): Promise<SessionUser> {
  if (isSupabaseConfigured) {
    const { error } = await getSupabase().auth.signInAnonymously();
    if (error) throw new Error(heAuthError(error.message));
    return (await getUser())!;
  }
  const u = { id: "guest-" + crypto.randomUUID(), email: null, isGuest: true };
  ls.set(LS_SESSION, u);
  return u;
}

export async function signOut() {
  if (isSupabaseConfigured) await getSupabase().auth.signOut();
  ls.del(LS_SESSION);
}

const DEFAULT_PROFILE = (u: SessionUser): Profile => ({
  id: u.id,
  email: u.email,
  playback_speed: 1,
  onboarding_seen: false,
});

export async function getProfile(u: SessionUser): Promise<Profile> {
  if (isSupabaseConfigured) {
    const sb = getSupabase();
    const { data } = await sb.from("profiles").select("*").eq("id", u.id).maybeSingle();
    if (data) return { ...data, playback_speed: Number(data.playback_speed) } as Profile;
    const p = DEFAULT_PROFILE(u);
    await sb.from("profiles").upsert(p);
    return p;
  }
  return ls.get<Profile>(LS_PROFILE(u.id), DEFAULT_PROFILE(u));
}

export async function updateProfile(u: SessionUser, patch: Partial<Pick<Profile, "playback_speed" | "onboarding_seen">>) {
  if (isSupabaseConfigured) {
    const { error } = await getSupabase().from("profiles").update(patch).eq("id", u.id);
    if (error) throw error;
    return;
  }
  const p = ls.get<Profile>(LS_PROFILE(u.id), DEFAULT_PROFILE(u));
  ls.set(LS_PROFILE(u.id), { ...p, ...patch });
}

"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when Supabase env vars are set. Otherwise the website runs in "local mode" (browser storage). */
export const isSupabaseConfigured = /^https?:\/\//.test(URL) && KEY.length > 20 && !URL.includes("YOUR-PROJECT");

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) throw new Error("Supabase is not configured");
  if (!client) client = createBrowserClient(URL, KEY);
  return client;
}

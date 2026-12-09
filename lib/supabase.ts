import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// The publishable key is meant to be public: row-level security in the
// database makes sure only your signed-in account can read your notes.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://aixvnxxhzjlgwxjosquj.supabase.co";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_x29vuA_9t0ogbCT-lYTV9Q_PewV1EHd";

let browser: SupabaseClient | null = null;

export function supabase() {
  return (browser ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "yapnotes.auth" },
    // Give up after 10s so a bad connection never freezes the app; the cached copy shows instead.
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10000) }),
    },
  }));
}

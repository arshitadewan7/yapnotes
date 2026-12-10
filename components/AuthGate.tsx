"use client";
import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import NoteView from "@/components/NoteView";
import { SAMPLE } from "@/lib/sample";
import { supabase } from "@/lib/supabase";

const SessionCtx = createContext<Session | null>(null);
export const useSession = () => useContext(SessionCtx);

// Shows a sign-in screen until you're signed in, then the app.
export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setChecked(true);
    });
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Local design preview only (never set in production): skip sign-in.
  if (process.env.NEXT_PUBLIC_DEMO === "1" && !session) {
    const demo = { user: { email: "arshita@example.com", user_metadata: { full_name: "Arshita Dewan" } } } as unknown as Session;
    return <SessionCtx.Provider value={demo}>{children}</SessionCtx.Provider>;
  }
  if (!checked) return null;
  if (!session) return <SignIn />;
  return <SessionCtx.Provider value={session}>{children}</SessionCtx.Provider>;
}

function SignIn() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // If Google sends you back with an error, show it.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search + window.location.hash.replace(/^#/, "&"));
    const e = params.get("error_description");
    if (e) setErr(e.replace(/\+/g, " "));
  }, []);

  async function google() {
    setBusy(true);
    setErr("");
    const { error } = await supabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin, queryParams: { prompt: "select_account" } },
    });
    if (error) {
      setErr(error.message);
      setBusy(false);
    }
    // on success the page goes to Google, then comes back signed in
  }

  return (
    <main className="landing">
      <p className="wordmark">
        <span className="mark">
          <i />
        </span>
        yapnotes
      </p>
      <h1>
        Say it out loud.
        <span>Remember it for real.</span>
      </h1>
      <p className="landing-sub">
        Explain what you learned in your own words. Get a page that looks handwritten, then recite it until it sticks.
      </p>
      <div className="shot" aria-hidden="true">
        <div className="shot-page">
          <NoteView note={{ ...SAMPLE, theme: "blush", lastRecite: { score: 86, nailed: [], missed: [], wrong: [], tip: "", at: 0 } }} />
        </div>
        <div className="shot-sticky">
          <b>You might&apos;ve missed</b>
          why is nucleation the slow step?
        </div>
      </div>
      <button className="btn btn-ghost google" onClick={google} disabled={busy}>
        <GoogleLogo />
        {busy ? "Opening Google…" : "Continue with Google"}
      </button>
      {err && <p className="error">{err}</p>}
      <p className="fine">Your pages are saved to your account and backed up, so they&apos;re on every device you sign in on.</p>
    </main>
  );
}

function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

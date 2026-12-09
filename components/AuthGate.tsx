"use client";
import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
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

  if (!checked) return null;
  if (!session) return <SignIn />;
  return <SessionCtx.Provider value={session}>{children}</SessionCtx.Provider>;
}

function SignIn() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    const auth = supabase().auth;
    if (mode === "in") {
      const { error } = await auth.signInWithPassword({ email, password });
      if (error) setErr(error.message === "Email not confirmed" ? "Confirm your email first (check your inbox), then sign in." : error.message);
    } else {
      const { data, error } = await auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) setErr(error.message);
      else if (!data.session) {
        setMsg("Check your email and tap the confirm link. Then come back here and sign in.");
        setMode("in");
      }
    }
    setBusy(false);
  }

  return (
    <main className="home signin">
      <h1 className="logo">
        yapnotes<span className="logo-dot">.</span>
      </h1>
      <p className="tagline">say it out loud. get pretty notes. actually remember it.</p>
      <form onSubmit={submit} className="signin-form">
        <h2>{mode === "in" ? "sign in" : "make your account"}</h2>
        <input type="email" required autoComplete="email" placeholder="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input
          type="password"
          required
          minLength={6}
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          placeholder="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="primary" disabled={busy}>
          {busy ? "…" : mode === "in" ? "sign in" : "sign up"}
        </button>
        {msg && <p className="ok">{msg}</p>}
        {err && <p className="error">{err}</p>}
        <button type="button" className="link" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "first time? make an account" : "already have one? sign in"}
        </button>
      </form>
    </main>
  );
}

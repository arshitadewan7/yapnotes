"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import YapSheet from "@/components/YapSheet";
import { makeNote } from "@/lib/api";
import { SAMPLE } from "@/lib/sample";
import { createNote, getPasscode, loadNotes, setPasscode } from "@/lib/store";
import type { Note } from "@/lib/types";

function ago(t: number) {
  const d = Math.round((Date.now() - t) / 86400000);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 7) return `${d} days ago`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export default function Home() {
  const router = useRouter();
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  const [yapping, setYapping] = useState(false);
  const [settings, setSettings] = useState(false);
  const [code, setCode] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    setNotes(loadNotes());
    setCode(getPasscode());
    setReady(true);
  }, []);

  const shown = q
    ? notes.filter((n) =>
        (n.title + " " + JSON.stringify(n.blocks)).toLowerCase().includes(q.toLowerCase()),
      )
    : notes;

  return (
    <main className="home">
      <header className="home-head">
        <h1 className="logo">
          yapnotes<span className="logo-dot">.</span>
        </h1>
        <button className="ghost icon" onClick={() => setSettings(true)} aria-label="Settings">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </button>
      </header>
      <p className="tagline">say it out loud. get pretty notes. actually remember it.</p>

      {notes.length > 2 && (
        <input className="search" placeholder="search your notes" value={q} onChange={(e) => setQ(e.target.value)} />
      )}

      {ready && notes.length === 0 && (
        <div className="empty">
          <p className="empty-big">nothing here yet</p>
          <p>just learned something? tap the mic and explain it in your own words. i&apos;ll turn it into notes.</p>
          <button
            className="link"
            onClick={() => {
              const { transcript, ...draft } = SAMPLE;
              router.push(`/note/${createNote(draft, transcript).id}`);
            }}
          >
            see an example note →
          </button>
        </div>
      )}

      <div className="cards">
        {shown.map((n) => (
          <Link key={n.id} href={`/note/${n.id}`} className={`card theme-${n.theme}`}>
            <span className="card-emoji">{n.emoji}</span>
            <span className="card-main">
              <span className="card-title">{n.title}</span>
              <span className="card-meta">
                {ago(n.updatedAt)}
                {n.lastRecite ? ` · recall ${n.lastRecite.score}%` : n.gaps.length ? ` · ${n.gaps.length} gaps` : ""}
              </span>
            </span>
          </Link>
        ))}
      </div>

      <button className="fab" onClick={() => setYapping(true)}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <rect x="9" y="3" width="6" height="12" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
        yap
      </button>

      {yapping && (
        <YapSheet
          mode="new"
          onClose={() => setYapping(false)}
          onTranscript={async (text) => {
            const draft = await makeNote(text);
            const note = createNote(draft, text);
            router.push(`/note/${note.id}`);
          }}
        />
      )}

      {settings && (
        <div className="modal" onClick={() => setSettings(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>passcode</h3>
            <p>the one you set as APP_PASSCODE when deploying. it stops anyone else using your AI credit.</p>
            <input type="password" value={code} onChange={(e) => setCode(e.target.value)} placeholder="passcode" />
            <button
              className="primary"
              onClick={() => {
                setPasscode(code);
                setSettings(false);
              }}
            >
              save
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

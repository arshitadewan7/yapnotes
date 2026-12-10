"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/components/AuthGate";
import YapSheet from "@/components/YapSheet";
import { makeNote } from "@/lib/api";
import { activeDays, dueNotes, dueText, isDue, streak, thisWeek, whenText } from "@/lib/review";
import { SAMPLE } from "@/lib/sample";
import { cachedNotes, clearDeviceCache, createNote, exportNotes, hasUnsynced, syncNotes } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import type { Block, Note } from "@/lib/types";

function hello(name: string) {
  const h = new Date().getHours();
  const part = h < 5 ? "Up late" : h < 12 ? "Morning" : h < 17 ? "Afternoon" : h < 22 ? "Evening" : "Up late";
  return name ? `${part}, ${name}.` : `${part}.`;
}

// A few lines of the note for the page preview.
function previewLines(blocks: Block[]) {
  const out: string[] = [];
  for (const b of blocks) {
    if (b.type === "bullet") out.push(b.text);
    else if (b.type === "definition") out.push(`${b.term}: ${b.meaning}`);
    else if (b.type === "flow") out.push(b.steps.join(" → "));
    if (out.length >= 6) break;
  }
  return out.map((l) => l.replace(/\*\*/g, "").replace(/->/g, "→"));
}

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

export default function Home() {
  const router = useRouter();
  const session = useSession();
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  const [yapping, setYapping] = useState(false);
  const [settings, setSettings] = useState(false);
  const [sync, setSync] = useState<"syncing" | "ok" | "offline">("syncing");
  const [q, setQ] = useState("");

  const meta = session?.user.user_metadata || {};
  const fullName = String(meta.full_name || meta.name || "");
  const first = fullName.split(" ")[0];
  const avatar: string | undefined = meta.avatar_url || meta.picture;

  useEffect(() => {
    setNotes(cachedNotes());
    setReady(true);
    syncNotes()
      .then((n) => {
        setNotes(n);
        setSync(hasUnsynced() ? "offline" : "ok");
      })
      .catch(() => setSync("offline"));
  }, []);

  const due = useMemo(() => dueNotes(notes), [notes]);
  const days = useMemo(() => activeDays(notes), [notes]);
  const run = streak(days);
  const next = due[0];
  const shown = q
    ? notes.filter((n) => (n.title + " " + JSON.stringify(n.blocks)).toLowerCase().includes(q.toLowerCase()))
    : notes;

  const sub = !notes.length
    ? "Learned something today? Say it out loud and it becomes a page you'll actually remember."
    : due.length
      ? `${due.length} ${due.length === 1 ? "page is" : "pages are"} ready to recite. It takes about two minutes each.`
      : "You're all caught up. Learn something new and teach it back.";

  const today = new Date().toDateString();

  return (
    <main className="app">
      <header className="topbar">
        <p className="wordmark">
          <span className="mark">
            <i />
          </span>
          yapnotes
        </p>
        <button className="avatar-btn" onClick={() => setSettings(true)} aria-label="Account and settings">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" referrerPolicy="no-referrer" />
          ) : (
            (first || "?")[0].toUpperCase()
          )}
        </button>
      </header>

      <section className="hero">
        <p className="hero-date">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1>{hello(first)}</h1>
        <p>{sub}</p>
      </section>

      {notes.length > 0 && (
        <section className="week" aria-label="This week">
          <div className="days">
            {thisWeek().map((d, i) => {
              const key = d.toDateString();
              return (
                <span key={key} className={`day ${days.has(key) ? "on" : ""} ${key === today ? "today" : ""}`}>
                  <i />
                  {DAY_LETTERS[i]}
                </span>
              );
            })}
          </div>
          <div className="streak">
            <b>{run}</b>
            <span>day streak</span>
          </div>
        </section>
      )}

      {next && (
        <Link href={`/note/${next.id}?recite=1`} className={`upnext theme-${next.theme}`}>
          <div>
            <p className="upnext-label">Up next</p>
            <h2>{next.title}</h2>
            <p className="upnext-meta">
              {next.lastRecite
                ? `Last time you got ${next.lastRecite.score}%. Beat it.`
                : `Made ${whenText(next.createdAt)}. See what stuck.`}
            </p>
            <span className="btn btn-ink">Start recital</span>
          </div>
          <div className="thumb" aria-hidden="true">
            <span className="tape" />
            <b>{next.title}</b>
            <i className="ln" />
            <i className="ln" />
            <i className="ln" />
            <i className="ln" />
            <i className="ln" />
            {next.lastRecite && <i className="grade">{next.lastRecite.score}</i>}
          </div>
        </Link>
      )}

      {ready && notes.length === 0 && (
        <section className="welcome">
          <h2>How yapnotes works</h2>
          <ol className="steps">
            <li>
              <span>
                <b>Learn something.</b> A video, a lecture, a chat with ChatGPT.
              </span>
            </li>
            <li>
              <span>
                <b>Tap Yap and teach it back.</b> Messy is fine.
              </span>
            </li>
            <li>
              <span>
                <b>Get a handwritten-style page</b> plus the bits you missed.
              </span>
            </li>
            <li>
              <span>
                <b>Recite it from memory</b> when it comes up next. That&apos;s what makes it stick.
              </span>
            </li>
          </ol>
          <button
            className="link"
            onClick={async () => {
              const { transcript, ...draft } = SAMPLE;
              const n = await createNote(draft, transcript);
              router.push(`/note/${n.id}`);
            }}
          >
            See an example page
          </button>
        </section>
      )}

      {notes.length > 0 && (
        <section aria-label="Your pages">
          <div className="section-head">
            <h2>Library</h2>
            <span>
              {notes.length} {notes.length === 1 ? "page" : "pages"}
            </span>
          </div>
          {notes.length > 3 && (
            <input className="search" placeholder="Search your pages" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search your pages" />
          )}
          <div className="library">
            {shown.map((n) => {
              const dueNow = isDue(n);
              return (
                <Link key={n.id} href={`/note/${n.id}`} className={`item theme-${n.theme}`}>
                  <div className="sheet-mini">
                    <span className="tape" />
                    <div className="lines">
                      <h3>{n.title}</h3>
                      <ul>
                        {previewLines(n.blocks).map((l, i) => (
                          <li key={i}>{l}</li>
                        ))}
                      </ul>
                    </div>
                    {n.lastRecite && (
                      <span className="grade" aria-label={`Last recall ${n.lastRecite.score}%`}>
                        {n.lastRecite.score}
                      </span>
                    )}
                  </div>
                  <div className="item-info">
                    <b>
                      {n.emoji} {n.title}
                    </b>
                    <span className={`pill ${dueNow ? "due" : ""}`}>{dueNow ? "Ready to recite" : dueText(n).replace(/^recite/, "Recite")}</span>
                  </div>
                </Link>
              );
            })}
          </div>
          {q && shown.length === 0 && <p className="hero-date">No pages match &ldquo;{q}&rdquo;.</p>}
        </section>
      )}

      <div className="dock">
        <button className="yap" onClick={() => setYapping(true)}>
          <span className="dot">
            <i />
          </span>
          <b>Yap</b>
        </button>
      </div>

      {yapping && (
        <YapSheet
          mode="new"
          onClose={() => setYapping(false)}
          onTranscript={async (text) => {
            const draft = await makeNote(text);
            const note = await createNote(draft, text);
            router.push(`/note/${note.id}`);
          }}
        />
      )}

      {settings && (
        <div className="modal" onClick={() => setSettings(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Account and settings">
            <span className="grabber" />
            <div className="me">
              <span className="avatar-btn">
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatar} alt="" referrerPolicy="no-referrer" />
                ) : (
                  (first || "?")[0].toUpperCase()
                )}
              </span>
              <div>
                <b>{fullName || "You"}</b>
                <small>{session?.user.email}</small>
              </div>
            </div>
            <div className="rows">
              <p>
                Backup
                <span className={`state ${sync}`}>
                  {sync === "ok" ? "All pages backed up" : sync === "syncing" ? "Backing up…" : "Waiting for connection"}
                </span>
              </p>
              <button onClick={exportNotes}>
                Download a copy of my pages
                <span className="state syncing">.json</span>
              </button>
              <button
                className="danger"
                onClick={async () => {
                  if (hasUnsynced() && !confirm("Some pages haven't backed up yet and would be lost if you sign out now. Sign out anyway?")) return;
                  await supabase().auth.signOut();
                  clearDeviceCache();
                }}
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

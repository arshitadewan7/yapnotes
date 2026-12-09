"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/components/AuthGate";
import YapSheet from "@/components/YapSheet";
import { makeNote } from "@/lib/api";
import { dueNotes, dueText, isDue, whenText } from "@/lib/review";
import { SAMPLE } from "@/lib/sample";
import { cachedNotes, clearDeviceCache, createNote, exportNotes, hasUnsynced, syncNotes } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import type { Block, Note } from "@/lib/types";

function greeting(name: string) {
  const h = new Date().getHours();
  const part = h < 5 ? "up late" : h < 12 ? "morning" : h < 17 ? "hey" : h < 22 ? "evening" : "up late";
  return name ? `${part}, ${name}` : part;
}

// A few lines of the note, for the page preview on the home screen.
function previewLines(blocks: Block[]) {
  const out: string[] = [];
  for (const b of blocks) {
    if (b.type === "bullet") out.push(b.text);
    else if (b.type === "definition") out.push(`${b.term}: ${b.meaning}`);
    else if (b.type === "flow") out.push(b.steps.join(" → "));
    if (out.length >= 5) break;
  }
  return out.map((l) => l.replace(/\*\*/g, "").replace(/->/g, "→"));
}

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
  const first = String(meta.full_name || meta.name || "").split(" ")[0].toLowerCase();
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
  const next = due[0];
  const shown = q
    ? notes.filter((n) => (n.title + " " + JSON.stringify(n.blocks)).toLowerCase().includes(q.toLowerCase()))
    : notes;

  const subline = !notes.length
    ? "learned something today? explain it out loud and it becomes a page."
    : due.length
      ? `${due.length} ${due.length === 1 ? "page is" : "pages are"} ready to recite.`
      : "nothing to recite right now. learn something new?";

  return (
    <main className="home">
      <header className="home-top">
        <p className="wordmark">
          yapnotes<i>.</i>
        </p>
        <button className="icon-btn" onClick={() => setSettings(true)} aria-label="Settings">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
        </button>
      </header>

      <h1 className="greeting">{greeting(first)}</h1>
      <p className="subline">{subline}</p>

      {next && (
        <Link href={`/note/${next.id}?recite=1`} className={`upnext theme-${next.theme}`}>
          <span className="tape" />
          <p className="upnext-kicker">up next</p>
          <h2 className="upnext-title">
            {next.emoji} {next.title}
          </h2>
          <p className="upnext-meta">
            {next.lastRecite
              ? `you got ${next.lastRecite.score}% ${whenText(next.lastRecite.at)}. let's beat it.`
              : `made ${whenText(next.createdAt)}, never recited. see what stuck.`}
          </p>
          <span className="btn btn-ink">Recite from memory</span>
          {due.length > 1 && <p className="upnext-more">then {due.length - 1} more after this</p>}
        </Link>
      )}

      {ready && notes.length === 0 && (
        <section className="empty grid-paper theme-blush">
          <span className="tape" />
          <h2>how it works</h2>
          <ol>
            <li>watch or read something</li>
            <li>tap yap and teach it back, messy is fine</li>
            <li>get a pretty page + what you missed</li>
            <li>come back and recite it from memory</li>
          </ol>
          <button
            className="btn-text"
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
        <>
          <div className="shelf-head">
            <h2>your pages</h2>
            <span>{notes.length}</span>
          </div>
          {notes.length > 3 && (
            <input className="search" placeholder="Search your pages" value={q} onChange={(e) => setQ(e.target.value)} />
          )}
          <div className="pages">
            {shown.map((n) => {
              const dueNow = isDue(n);
              return (
                <Link key={n.id} href={`/note/${n.id}`} className={`page grid-paper theme-${n.theme}`}>
                  <span className="tape" />
                  <h3 className="page-title">{n.title}</h3>
                  <ul className="page-lines">
                    {previewLines(n.blocks).map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ul>
                  <p className={`page-foot ${dueNow ? "due" : ""}`}>{dueNow ? "ready to recite" : dueText(n)}</p>
                  {n.lastRecite && (
                    <span className="grade" aria-label={`Last recall ${n.lastRecite.score}%`}>
                      {n.lastRecite.score}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
          {q && shown.length === 0 && <p className="subline">nothing matches &ldquo;{q}&rdquo;.</p>}
        </>
      )}

      <div className="yap-dock">
        <button className="yap-btn" onClick={() => setYapping(true)}>
          <span className="rec">
            <i />
          </span>
          <b>yap</b>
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
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Settings">
            <span className="grabber" />
            <div className="me">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar} alt="" referrerPolicy="no-referrer" />
              ) : (
                <span className="avatar">{(first || "?")[0]}</span>
              )}
              <div>
                <b>{first || "you"}</b>
                <small>{session?.user.email}</small>
              </div>
            </div>
            <p className={`sync sync-${sync}`}>
              {sync === "ok"
                ? "All your pages are backed up."
                : sync === "syncing"
                  ? "Backing up…"
                  : "Some pages are only on this phone for now. They'll back up next time you're online."}
            </p>
            <button className="btn btn-paper" onClick={exportNotes}>
              Download a backup
            </button>
            <button
              className="btn btn-paper"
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
      )}
    </main>
  );
}

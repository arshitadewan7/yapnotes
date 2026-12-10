"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/components/AuthGate";
import YapSheet from "@/components/YapSheet";
import { makeNote } from "@/lib/api";
import { NotebookCover, PageCard } from "@/components/Shelf";
import { groupNotebooks, notebookNames } from "@/lib/notebooks";
import { whenText } from "@/lib/review";
import { SAMPLE } from "@/lib/sample";
import { cachedNotes, clearDeviceCache, createNote, exportNotes, hasUnsynced, syncNotes } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import type { Note } from "@/lib/types";

function hello(name: string) {
  const h = new Date().getHours();
  const part = h < 5 ? "Up late" : h < 12 ? "Morning" : h < 17 ? "Afternoon" : h < 22 ? "Evening" : "Up late";
  return name ? `${part}, ${name}.` : `${part}.`;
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

  const shelf = useMemo(() => groupNotebooks(notes), [notes]);
  const last = notes[0]; // most recently edited page
  const shown = q
    ? notes.filter((n) => (n.title + " " + JSON.stringify(n.blocks)).toLowerCase().includes(q.toLowerCase()))
    : notes;

  const sub = !notes.length
    ? "Learning something? Read it out loud and get neat notes you can keep adding to."
    : `${notes.length} ${notes.length === 1 ? "page" : "pages"} of notes in ${shelf.length} ${shelf.length === 1 ? "notebook" : "notebooks"}.`;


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

      {last && (
        <Link href={`/note/${last.id}?add=1`} className={`upnext theme-${last.theme}`}>
          <div>
            <p className="upnext-label">Pick up where you left off</p>
            <h2>{last.title}</h2>
            <p className="upnext-meta">
              Edited {whenText(last.updatedAt)}. Read the next part and it&apos;s added to this page.
            </p>
            <span className="btn btn-ink">Keep reading</span>
          </div>
          <div className="thumb" aria-hidden="true">
            <span className="tape" />
            <b>{last.title}</b>
            <i className="ln" />
            <i className="ln" />
            <i className="ln" />
            <i className="ln" />
            <i className="ln" />
          </div>
        </Link>
      )}

      {ready && notes.length === 0 && (
        <section className="welcome">
          <h2>How it works</h2>
          <ol className="steps">
            <li>
              <span>
                <b>Open what you&apos;re learning.</b> A ChatGPT answer, an article, your textbook.
              </span>
            </li>
            <li>
              <span>
                <b>Tap Yap and read it out loud.</b> Pause whenever you like.
              </span>
            </li>
            <li>
              <span>
                <b>Get neat, handwritten-style notes,</b> filed into the right notebook.
              </span>
            </li>
            <li>
              <span>
                <b>Keep reading</b> and the new notes are added to the same page.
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
        <section aria-label="Your notebooks">
          <div className="section-head">
            <h2>Notebooks</h2>
            <span>
              {shelf.length} {shelf.length === 1 ? "notebook" : "notebooks"}, {notes.length} {notes.length === 1 ? "page" : "pages"}
            </span>
          </div>
          {notes.length > 3 && (
            <input className="search" placeholder="Search all your pages" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search all your pages" />
          )}
          {q ? (
            <>
              <div className="library">
                {shown.map((n) => (
                  <PageCard key={n.id} n={n} />
                ))}
              </div>
              {shown.length === 0 && <p className="hero-date">No pages match &ldquo;{q}&rdquo;.</p>}
            </>
          ) : (
            <div className="shelf">
              {shelf.map((nb) => (
                <NotebookCover key={nb.name} nb={nb} />
              ))}
            </div>
          )}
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
            const draft = await makeNote(text, undefined, notebookNames(notes));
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

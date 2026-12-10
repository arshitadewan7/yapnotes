"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import NoteView from "@/components/NoteView";
import YapSheet from "@/components/YapSheet";
import { makeNote } from "@/lib/api";
import { LOOSE, notebookHref, notebookNames, notebookOf } from "@/lib/notebooks";
import { whenText } from "@/lib/review";
import { cachedNote, cachedNotes, deleteNote, fetchNote, saveNote } from "@/lib/store";
import type { Note, Theme } from "@/lib/types";

const THEMES: Theme[] = ["blush", "sky", "sage", "lilac"];

export default function NotePageWrapper() {
  return (
    <Suspense>
      <NotePage />
    </Suspense>
  );
}

function NotePage() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const [note, setNote] = useState<Note | null>(null);
  const [missing, setMissing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [menu, setMenu] = useState(false);
  const [fresh, setFresh] = useState(0); // bumps after adding, to scroll to the new notes

  useEffect(() => {
    // Show the copy on this phone straight away, then refresh from the backup.
    const local = cachedNote(id);
    if (local) setNote(local);
    if (search.get("add") === "1") {
      setAdding(true);
      router.replace(`/note/${id}`);
    }
    fetchNote(id).then((n) => {
      if (n) setNote((cur) => (cur && cur.updatedAt > n.updatedAt ? cur : n));
      else if (!local) setMissing(true);
    });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // After adding, bring the new notes into view.
  useEffect(() => {
    if (!fresh) return;
    document.querySelector(".paper > :last-child")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [fresh]);

  function update(next: Note) {
    setNote(next);
    saveNote(next); // saved on the phone instantly, backed up in the background
  }

  if (missing)
    return (
      <main className="app">
        <section className="hero">
          <h1>Page not found.</h1>
          <p>It may have been deleted on another device.</p>
        </section>
        <Link href="/" className="btn btn-ink">
          Back to your notebooks
        </Link>
      </main>
    );
  if (!note) return null;

  const book = notebookOf(note);
  const allBooks = [...new Set([...notebookNames(cachedNotes()), ...(book !== LOOSE ? [book] : [])])].sort();
  const parts = note.transcripts.length;

  return (
    <main className={`note-page theme-${note.theme}`}>
      <header className="note-bar">
        <Link href={notebookHref(book)} className="icon-btn" aria-label={`Back to ${book}`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <div className="note-bar-title">
          <b>
            {note.emoji} {note.title}
          </b>
          <span>
            {book}, edited {whenText(note.updatedAt)}
          </span>
        </div>
        <button className="icon-btn" onClick={() => setMenu((m) => !m)} aria-label="Page options" aria-expanded={menu}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="5" cy="12" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="19" cy="12" r="2" />
          </svg>
        </button>
        {menu && (
          <div className="popover">
            <p>Notebook</p>
            <select
              className="nb-select"
              value={book === LOOSE ? "" : book}
              onChange={(e) => {
                let next = e.target.value;
                if (next === "__new") {
                  next = (prompt("Name the new notebook (e.g. Chemistry)") || "").trim();
                  if (!next) return;
                }
                update({ ...note, notebook: next, updatedAt: Date.now() });
              }}
            >
              <option value="">{LOOSE}</option>
              {allBooks.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
              <option value="__new">New notebook…</option>
            </select>
            <p>Tape colour</p>
            <div className="swatches">
              {THEMES.map((t) => (
                <button
                  key={t}
                  className={`swatch theme-${t} ${t === note.theme ? "on" : ""}`}
                  onClick={() => update({ ...note, theme: t })}
                  aria-label={`${t} theme`}
                  aria-pressed={t === note.theme}
                />
              ))}
            </div>
            <button
              className="danger"
              onClick={async () => {
                if (!confirm(`Delete "${note.title}"? This can't be undone.`)) return;
                try {
                  await deleteNote(note.id);
                  router.push(notebookHref(book));
                } catch {
                  alert("Couldn't delete right now. Check your connection and try again.");
                }
              }}
            >
              Delete page
            </button>
          </div>
        )}
      </header>

      <NoteView note={note} />

      <details className="said">
        <summary>
          What you read ({parts} {parts === 1 ? "recording" : "recordings"})
        </summary>
        {note.transcripts.map((t, i) => (
          <p key={i}>&ldquo;{t}&rdquo;</p>
        ))}
      </details>

      <div className="toolbar">
        <button className="btn btn-ink keep" onClick={() => setAdding(true)}>
          <span className="rec-dot" />
          Keep reading
        </button>
      </div>

      {adding && (
        <YapSheet
          mode="add"
          topic={note.title}
          onClose={() => setAdding(false)}
          onTranscript={async (text) => {
            const next = await makeNote(text, {
              title: note.title,
              emoji: note.emoji,
              notebook: note.notebook || "",
              blocks: note.blocks,
              gaps: [],
              questions: [],
            });
            update({ ...note, blocks: next.blocks, updatedAt: Date.now(), transcripts: [...note.transcripts, text] });
            setFresh((f) => f + 1);
            setAdding(false);
          }}
        />
      )}
    </main>
  );
}

"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import NoteView from "@/components/NoteView";
import YapSheet from "@/components/YapSheet";
import { grade, makeNote } from "@/lib/api";
import { LOOSE, notebookHref, notebookNames, notebookOf } from "@/lib/notebooks";
import { dueText, isDue, whenText } from "@/lib/review";
import { cachedNote, cachedNotes, deleteNote, fetchNote, saveNote } from "@/lib/store";
import type { Note, ReciteResult, Theme } from "@/lib/types";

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
  const [sheet, setSheet] = useState<"add" | "recite" | null>(null);
  const [result, setResult] = useState<ReciteResult | null>(null);
  const [flipped, setFlipped] = useState<Set<number>>(new Set());
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    // Show the copy on this phone straight away, then refresh from the backup.
    const local = cachedNote(id);
    if (local) setNote(local);
    if (search.get("recite") === "1") {
      setSheet("recite");
      router.replace(`/note/${id}`);
    }
    fetchNote(id).then((n) => {
      if (n) setNote((cur) => (cur && cur.updatedAt > n.updatedAt ? cur : n));
      else if (!local) setMissing(true);
    });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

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
          Back to your pages
        </Link>
      </main>
    );
  if (!note) return null;

  const draft = {
    title: note.title,
    emoji: note.emoji,
    notebook: note.notebook || "",
    blocks: note.blocks,
    gaps: note.gaps,
    questions: note.questions,
  };
  const book = notebookOf(note);
  const allBooks = [...new Set([...notebookNames(cachedNotes()), ...(book !== LOOSE ? [book] : [])])].sort();
  const dueNow = isDue(note);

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
          <span className={dueNow ? "due" : ""}>
            {dueNow ? "Ready to recite" : dueText(note).replace(/^recite/, "Recite")}
            {note.lastRecite ? `, last ${note.lastRecite.score}%` : ""}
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

      {note.gaps.length > 0 && (
        <section className="sticky">
          <h3>You might&apos;ve missed</h3>
          <ul>
            {note.gaps.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
          <button className="link" onClick={() => setSheet("add")}>
            Explain these now
          </button>
        </section>
      )}

      {note.questions.length > 0 && (
        <section>
          <div className="block-head">
            <h3>Quick quiz</h3>
            <p>Answer in your head, then tap to check.</p>
          </div>
          <div className="flashcards">
            {note.questions.map((qa, i) => {
              const open = flipped.has(i);
              return (
                <button
                  key={i}
                  className={`flash ${open ? "flipped" : ""}`}
                  aria-pressed={open}
                  onClick={() =>
                    setFlipped((s) => {
                      const n = new Set(s);
                      if (n.has(i)) n.delete(i);
                      else n.add(i);
                      return n;
                    })
                  }
                >
                  {open ? qa.a : qa.q}
                  <small>
                    {i + 1} of {note.questions.length}
                    {open ? ", tap to hide" : ""}
                  </small>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <details className="said">
        <summary>What you said ({note.transcripts.length} {note.transcripts.length === 1 ? "recording" : "recordings"})</summary>
        {note.transcripts.map((t, i) => (
          <p key={i}>&ldquo;{t}&rdquo;</p>
        ))}
      </details>

      <div className="toolbar">
        <button className="btn btn-ghost" onClick={() => setSheet("add")}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Add more
        </button>
        <button className="btn btn-ink" onClick={() => setSheet("recite")}>
          <span className="rec-dot" />
          Recite
        </button>
      </div>

      {sheet && (
        <YapSheet
          mode={sheet}
          topic={note.title}
          onClose={() => setSheet(null)}
          onTranscript={async (text) => {
            if (sheet === "add") {
              const next = await makeNote(text, draft);
              update({ ...note, ...next, updatedAt: Date.now(), transcripts: [...note.transcripts, text] });
              setFlipped(new Set());
            } else {
              const r = await grade(draft, text);
              update({ ...note, lastRecite: { ...r, at: Date.now() } });
              setResult(r);
            }
            setSheet(null);
          }}
        />
      )}

      {result && (
        <ReciteResultView
          r={result}
          note={note}
          onClose={() => setResult(null)}
          onAgain={() => {
            setResult(null);
            setSheet("recite");
          }}
        />
      )}
    </main>
  );
}

function verdict(score: number) {
  if (score >= 90) return "You ate that.";
  if (score >= 75) return "So close.";
  if (score >= 50) return "Getting there.";
  return "Good first go.";
}

function ReciteResultView({ r, note, onClose, onAgain }: { r: ReciteResult; note: Note; onClose: () => void; onAgain: () => void }) {
  const next = dueText({ ...note, lastRecite: { ...r, at: Date.now() } }).replace(/^recite /, "");
  return (
    <div className="result" role="dialog" aria-modal="true" aria-label="Your recital, marked">
      <div className="result-body">
        <div className="result-top">
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <article className={`marked theme-${note.theme}`}>
          <span className="tape" />
          <span className="grade">{r.score}%</span>
          <h2>{verdict(r.score)}</h2>
          <p>
            {note.title}, recited {whenText(Date.now())}
          </p>

          {r.nailed.length > 0 && (
            <div className="r-group good">
              <h4>You remembered</h4>
              {r.nailed.map((x, i) => (
                <p key={i}>✓ {x}</p>
              ))}
            </div>
          )}
          {r.missed.length > 0 && (
            <div className="r-group miss">
              <h4>You left out</h4>
              {r.missed.map((x, i) => (
                <p key={i}>
                  <mark>{x}</mark>
                </p>
              ))}
            </div>
          )}
          {r.wrong.length > 0 && (
            <div className="r-group wrong">
              <h4>You mixed up</h4>
              {r.wrong.map((x, i) => (
                <p key={i}>
                  <s>{x.said}</s> <span>{x.correct}</span>
                </p>
              ))}
            </div>
          )}
          {r.tip && <p className="tip">{r.tip}</p>}
        </article>
        <p className="next-due">
          Next recital <b>{next}</b>. Better recall means a longer gap.
        </p>
        <div className="row">
          <button className="btn btn-ghost" onClick={onClose}>
            Review the page
          </button>
          <button className="btn btn-ink" onClick={onAgain}>
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import NoteView from "@/components/NoteView";
import YapSheet from "@/components/YapSheet";
import { grade, makeNote } from "@/lib/api";
import { deleteNote, fetchNote, saveNote } from "@/lib/store";
import type { Note, ReciteResult, Theme } from "@/lib/types";

const THEMES: Theme[] = ["blush", "sky", "sage", "lilac"];

export default function NotePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [note, setNote] = useState<Note | null>(null);
  const [missing, setMissing] = useState(false);
  const [sheet, setSheet] = useState<"add" | "recite" | null>(null);
  const [result, setResult] = useState<ReciteResult | null>(null);
  const [flipped, setFlipped] = useState<Set<number>>(new Set());
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    fetchNote(id).then((n) => {
      if (n) setNote(n);
      else setMissing(true);
    });
  }, [id]);

  function update(next: Note) {
    setNote(next);
    saveNote(next); // saved on the phone instantly, backed up to Supabase in the background
  }

  if (missing)
    return (
      <main className="home">
        <p className="empty-big">can&apos;t find that note</p>
        <Link href="/">← back</Link>
      </main>
    );
  if (!note) return null;

  const draft = { title: note.title, emoji: note.emoji, blocks: note.blocks, gaps: note.gaps, questions: note.questions };

  return (
    <main className={`note-page theme-${note.theme}`}>
      <header className="note-head">
        <Link href="/" className="ghost">
          ←
        </Link>
        <div className="swatches">
          {THEMES.map((t) => (
            <button
              key={t}
              className={`swatch theme-${t} ${t === note.theme ? "on" : ""}`}
              onClick={() => update({ ...note, theme: t })}
              aria-label={`${t} theme`}
            />
          ))}
        </div>
        <button className="ghost" onClick={() => setMenu((m) => !m)} aria-label="More">
          •••
        </button>
        {menu && (
          <div className="menu">
            <button
              onClick={async () => {
                if (!confirm(`Delete "${note.title}"? This can't be undone.`)) return;
                try {
                  await deleteNote(note.id);
                  router.push("/");
                } catch {
                  alert("Couldn't delete right now. Check your connection and try again.");
                }
              }}
            >
              delete note
            </button>
          </div>
        )}
      </header>

      <NoteView note={note} />

      {note.gaps.length > 0 && (
        <section className="sticky">
          <h3>you might&apos;ve missed</h3>
          {note.gaps.map((g, i) => (
            <p key={i}>☐ {g}</p>
          ))}
          <button className="link" onClick={() => setSheet("add")}>
            explain these →
          </button>
        </section>
      )}

      {note.questions.length > 0 && (
        <section className="quiz">
          <h3>quiz yourself</h3>
          <p className="quiz-hint">tap a card to flip it</p>
          <div className="flashcards">
            {note.questions.map((qa, i) => (
              <button
                key={i}
                className={`flash ${flipped.has(i) ? "flipped" : ""}`}
                onClick={() =>
                  setFlipped((s) => {
                    const n = new Set(s);
                    if (n.has(i)) n.delete(i);
                    else n.add(i);
                    return n;
                  })
                }
              >
                {flipped.has(i) ? <span className="flash-a">{qa.a}</span> : <span>{qa.q}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      <details className="said">
        <summary>what you said ({note.transcripts.length})</summary>
        {note.transcripts.map((t, i) => (
          <p key={i}>&ldquo;{t}&rdquo;</p>
        ))}
      </details>

      <div className="actions">
        <button className="secondary" onClick={() => setSheet("add")}>
          + add more
        </button>
        <button className="primary" onClick={() => setSheet("recite")}>
          recite it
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

      {result && <ReciteResultView r={result} onClose={() => setResult(null)} onAgain={() => { setResult(null); setSheet("recite"); }} />}
    </main>
  );
}

function ReciteResultView({ r, onClose, onAgain }: { r: ReciteResult; onClose: () => void; onAgain: () => void }) {
  const mood = r.score >= 85 ? "you ate that 💅" : r.score >= 60 ? "nearly there" : "good start, go again";
  return (
    <div className="sheet result" role="dialog" aria-modal="true">
      <div className="sheet-body">
        <div className="score" style={{ ["--p" as string]: r.score }}>
          <span>{r.score}%</span>
        </div>
        <h2 className="sheet-title">{mood}</h2>
        {r.nailed.length > 0 && (
          <div className="r-group good">
            <h4>nailed it</h4>
            {r.nailed.map((x, i) => (
              <p key={i}>✓ {x}</p>
            ))}
          </div>
        )}
        {r.missed.length > 0 && (
          <div className="r-group miss">
            <h4>forgot</h4>
            {r.missed.map((x, i) => (
              <p key={i}>○ {x}</p>
            ))}
          </div>
        )}
        {r.wrong.length > 0 && (
          <div className="r-group wrong">
            <h4>mixed up</h4>
            {r.wrong.map((x, i) => (
              <p key={i}>
                <s>{x.said}</s> → {x.correct}
              </p>
            ))}
          </div>
        )}
        {r.tip && <p className="tip">💡 {r.tip}</p>}
        <div className="row">
          <button className="secondary" onClick={onClose}>
            see note
          </button>
          <button className="primary" onClick={onAgain}>
            try again
          </button>
        </div>
      </div>
    </div>
  );
}

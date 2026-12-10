"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { PageCard } from "@/components/Shelf";
import YapSheet from "@/components/YapSheet";
import { makeNote } from "@/lib/api";
import { LOOSE, coverFor, labelSize, notebookNames, notebookOf } from "@/lib/notebooks";
import { dueNotes } from "@/lib/review";
import { cachedNotes, createNote, syncNotes } from "@/lib/store";
import type { Note } from "@/lib/types";

export default function NotebookPage() {
  const { name: raw } = useParams<{ name: string }>();
  const name = decodeURIComponent(raw);
  const router = useRouter();
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  const [yapping, setYapping] = useState(false);

  useEffect(() => {
    setNotes(cachedNotes());
    setReady(true);
    syncNotes().then(setNotes).catch(() => {});
  }, []);

  const pages = useMemo(() => notes.filter((n) => notebookOf(n) === name), [notes, name]);
  const due = useMemo(() => dueNotes(pages), [pages]);
  const cover = coverFor(name, notebookNames(notes));
  const style = { "--nb-paper": cover.paper, "--nb-spine": cover.spine, "--nb-ink": cover.ink } as CSSProperties;

  return (
    <main className="app">
      <header className="topbar">
        <Link href="/" className="icon-btn" aria-label="Back to notebooks">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
      </header>

      <section className="nb-hero" style={style}>
        <div className="nb-cover nb-hero-cover" aria-hidden="true">
          <span className="nb-band" />
          <div className="nb-label">
            <b style={{ fontSize: labelSize(name) * 0.75 }}>{name}</b>
          </div>
        </div>
        <div className="nb-hero-text">
          <h1>{name}</h1>
          <p>
            {pages.length} {pages.length === 1 ? "page" : "pages"}
            {due.length ? `, ${due.length} ready to recite` : ""}
          </p>
          {due.length > 0 && (
            <Link href={`/note/${due[0].id}?recite=1`} className="btn btn-ink">
              Recite {due.length > 1 ? "the first one" : "it"}
            </Link>
          )}
        </div>
      </section>

      {ready && pages.length === 0 && (
        <section className="welcome">
          <h2>This notebook is empty</h2>
          <p className="hero-date" style={{ margin: 0 }}>
            Tap Yap and explain something about {name === LOOSE ? "anything" : name}. It&apos;ll land here.
          </p>
        </section>
      )}

      <div className="library">
        {pages.map((n) => (
          <PageCard key={n.id} n={n} />
        ))}
      </div>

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
            const draft = await makeNote(text, undefined, name === LOOSE ? [] : [name]);
            // Yapping from inside a notebook always files the page here.
            const note = await createNote({ ...draft, notebook: name === LOOSE ? "" : name }, text);
            router.push(`/note/${note.id}`);
          }}
        />
      )}
    </main>
  );
}

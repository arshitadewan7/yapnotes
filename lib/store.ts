"use client";
import type { Note, NoteDraft, Theme } from "./types";

// Notes live on your phone (localStorage) for v1. No account needed.
const KEY = "yapnotes.notes.v1";
const PASS_KEY = "yapnotes.passcode";

export function loadNotes(): Note[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    const notes: Note[] = raw ? JSON.parse(raw) : [];
    return notes.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

function saveAll(notes: Note[]) {
  localStorage.setItem(KEY, JSON.stringify(notes));
}

export function getNote(id: string): Note | undefined {
  return loadNotes().find((n) => n.id === id);
}

export function saveNote(note: Note) {
  const notes = loadNotes().filter((n) => n.id !== note.id);
  saveAll([note, ...notes]);
}

export function deleteNote(id: string) {
  saveAll(loadNotes().filter((n) => n.id !== id));
}

const THEMES: Theme[] = ["blush", "sky", "sage", "lilac"];

export function createNote(draft: NoteDraft, transcript: string): Note {
  const now = Date.now();
  const note: Note = {
    ...draft,
    id: now.toString(36) + Math.random().toString(36).slice(2, 6),
    theme: THEMES[loadNotes().length % THEMES.length],
    createdAt: now,
    updatedAt: now,
    transcripts: [transcript],
  };
  saveNote(note);
  return note;
}

export function getPasscode() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(PASS_KEY) || "";
}

export function setPasscode(code: string) {
  localStorage.setItem(PASS_KEY, code);
}

"use client";
import { supabase } from "./supabase";
import type { Note, NoteDraft, Theme } from "./types";

// Notes are saved to Supabase (the real copy, backed up, works on any device)
// and cached on this device so they open instantly and still show offline.
// A change that couldn't reach Supabase is kept as "pending" and retried.

const CACHE = "yapnotes.notes.v1";
const PENDING = "yapnotes.pending";
const MIGRATED = "yapnotes.migrated";

type Row = {
  id: string;
  title: string;
  emoji: string;
  notebook: string | null;
  theme: Theme;
  blocks: Note["blocks"];
  gaps: string[];
  questions: Note["questions"];
  transcripts: string[];
  last_recite: Note["lastRecite"] | null;
  created_at: string;
  updated_at: string;
};

const toNote = (r: Row): Note => ({
  id: r.id,
  title: r.title,
  emoji: r.emoji,
  notebook: r.notebook || "",
  theme: r.theme,
  blocks: r.blocks,
  gaps: r.gaps,
  questions: r.questions,
  transcripts: r.transcripts,
  lastRecite: r.last_recite ?? undefined,
  createdAt: Date.parse(r.created_at),
  updatedAt: Date.parse(r.updated_at),
});

const toRow = (n: Note) => ({
  id: n.id,
  title: n.title,
  emoji: n.emoji,
  notebook: n.notebook || "",
  theme: n.theme,
  blocks: n.blocks,
  gaps: n.gaps,
  questions: n.questions,
  transcripts: n.transcripts,
  last_recite: n.lastRecite ?? null,
  created_at: new Date(n.createdAt).toISOString(),
  updated_at: new Date(n.updatedAt).toISOString(),
});

// ---------- local cache ----------
function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
const sortNotes = (notes: Note[]) => notes.sort((a, b) => b.updatedAt - a.updatedAt);
export function cachedNotes(): Note[] {
  if (typeof window === "undefined") return [];
  return sortNotes(readJSON<Note[]>(CACHE, []));
}
function writeCache(notes: Note[]) {
  localStorage.setItem(CACHE, JSON.stringify(notes));
}
function pending(): string[] {
  return readJSON<string[]>(PENDING, []);
}
function setPending(ids: string[]) {
  localStorage.setItem(PENDING, JSON.stringify([...new Set(ids)]));
}
export const hasUnsynced = () => pending().length > 0;

// ---------- sync ----------
async function push(note: Note) {
  const { error } = await supabase().from("notes").upsert(toRow(note));
  if (error) throw error;
}

// Fetch everything from Supabase, upload anything still pending, return the merged list.
export async function syncNotes(): Promise<Note[]> {
  const local = cachedNotes();

  // First sign-in on this device: upload notes made before sync existed.
  if (!localStorage.getItem(MIGRATED)) {
    setPending([...pending(), ...local.map((n) => n.id)]);
    localStorage.setItem(MIGRATED, "1");
  }

  const { data, error } = await supabase().from("notes").select("*").order("updated_at", { ascending: false });
  if (error) throw error;
  const remote = new Map((data as Row[]).map((r) => [r.id, toNote(r)]));

  const stillPending: string[] = [];
  for (const id of pending()) {
    const mine = local.find((n) => n.id === id);
    if (!mine) continue;
    const theirs = remote.get(id);
    if (theirs && theirs.updatedAt > mine.updatedAt) continue; // newer copy elsewhere wins
    try {
      await push(mine);
      remote.set(id, mine);
    } catch {
      stillPending.push(id);
      remote.set(id, mine);
    }
  }
  setPending(stillPending);
  const merged = sortNotes([...remote.values()]);
  writeCache(merged);
  return merged;
}

export function cachedNote(id: string): Note | undefined {
  return cachedNotes().find((n) => n.id === id);
}

export async function fetchNote(id: string): Promise<Note | undefined> {
  const cached = cachedNotes().find((n) => n.id === id);
  if (pending().includes(id)) return cached;
  const { data, error } = await supabase().from("notes").select("*").eq("id", id).maybeSingle();
  if (error || !data) return cached;
  const note = toNote(data as Row);
  writeCache([note, ...cachedNotes().filter((n) => n.id !== id)]);
  return note;
}

// Saves locally right away, then to Supabase. Resolves true once it's backed up.
export async function saveNote(note: Note): Promise<boolean> {
  writeCache([note, ...cachedNotes().filter((n) => n.id !== note.id)]);
  setPending([...pending(), note.id]);
  try {
    await push(note);
    setPending(pending().filter((id) => id !== note.id));
    return true;
  } catch {
    return false;
  }
}

export async function deleteNote(id: string) {
  const { error } = await supabase().from("notes").delete().eq("id", id);
  if (error) throw error;
  writeCache(cachedNotes().filter((n) => n.id !== id));
  setPending(pending().filter((p) => p !== id));
}

const THEMES: Theme[] = ["blush", "sky", "sage", "lilac"];

export async function createNote(draft: NoteDraft, transcript: string): Promise<Note> {
  const now = Date.now();
  const note: Note = {
    ...draft,
    id: now.toString(36) + Math.random().toString(36).slice(2, 8),
    theme: THEMES[cachedNotes().length % THEMES.length],
    createdAt: now,
    updatedAt: now,
    transcripts: [transcript],
  };
  await saveNote(note);
  return note;
}

// Download every note as a JSON file, an extra backup you keep yourself.
export function exportNotes() {
  const blob = new Blob([JSON.stringify(cachedNotes(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `yapnotes-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function clearDeviceCache() {
  [CACHE, PENDING].forEach((k) => localStorage.removeItem(k));
}

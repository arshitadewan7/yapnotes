import type { Note } from "./types";

// Light spaced repetition: the better you recalled it last time,
// the longer until it's due again.
const DAY = 86400000;

export function intervalDays(note: Note) {
  const s = note.lastRecite?.score;
  if (s === undefined) return 1;
  if (s >= 90) return 7;
  if (s >= 75) return 4;
  if (s >= 50) return 2;
  return 1;
}

export function dueAt(note: Note) {
  const from = note.lastRecite?.at ?? note.createdAt;
  return from + intervalDays(note) * DAY;
}

export const isDue = (note: Note, now = Date.now()) => dueAt(note) <= now;

export function dueNotes(notes: Note[]) {
  return notes.filter((n) => isDue(n)).sort((a, b) => dueAt(a) - dueAt(b));
}

export function whenText(t: number, now = Date.now()) {
  const days = Math.round((now - t) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function dueText(note: Note, now = Date.now()) {
  const d = Math.ceil((dueAt(note) - now) / DAY);
  if (d <= 0) return "ready to recite";
  if (d === 1) return "recite tomorrow";
  return `recite in ${d} days`;
}

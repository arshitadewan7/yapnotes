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

// Days you studied (made, added to or recited a page), for the week strip.
const dayKey = (t: number) => new Date(t).toDateString();

export function activeDays(notes: Note[]) {
  const days = new Set<string>();
  for (const n of notes) {
    days.add(dayKey(n.createdAt));
    days.add(dayKey(n.updatedAt));
    if (n.lastRecite) days.add(dayKey(n.lastRecite.at));
  }
  return days;
}

export function streak(days: Set<string>, now = Date.now()) {
  let count = 0;
  let t = now;
  if (!days.has(dayKey(t))) t -= DAY; // today doesn't break the streak until it's over
  while (days.has(dayKey(t))) {
    count++;
    t -= DAY;
  }
  return count;
}

// Monday to Sunday of this week.
export function thisWeek(now = Date.now()) {
  const d = new Date(now);
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
}

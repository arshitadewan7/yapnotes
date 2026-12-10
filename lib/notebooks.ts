import { isDue } from "./review";
import type { Note } from "./types";

// Pages are grouped into notebooks by subject. A page with no notebook
// lives in "Loose pages".
export const LOOSE = "Loose pages";

export type Notebook = {
  name: string;
  pages: Note[];
  due: number;
  updatedAt: number;
  cover: Cover;
};

export type Cover = { paper: string; spine: string; ink: string };

// Notebook cover colours. Each notebook gets the next colour in alphabetical
// order, so neighbours never share a colour (until there are more than six).
const COVERS: Cover[] = [
  { paper: "#f3b5c3", spine: "#e597a9", ink: "#6b2737" }, // blush
  { paper: "#a9cdee", spine: "#8bb7e0", ink: "#1f4b73" }, // sky
  { paper: "#b9d8a9", spine: "#9cc48a", ink: "#2f5a25" }, // sage
  { paper: "#cbbcef", spine: "#b3a0e4", ink: "#43337a" }, // lilac
  { paper: "#f5d98b", spine: "#eac466", ink: "#6b5113" }, // butter
  { paper: "#f7c4a3", spine: "#efa982", ink: "#713a1b" }, // peach
];
const LOOSE_COVER: Cover = { paper: "#e9e9e6", spine: "#d9d9d5", ink: "#525252" };

export function coverFor(name: string, allNames: string[]): Cover {
  if (name === LOOSE) return LOOSE_COVER;
  const i = allNames.indexOf(name);
  if (i >= 0) return COVERS[i % COVERS.length];
  let h = 0;
  for (const c of name.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COVERS[h % COVERS.length];
}

// Smaller label text for longer names so they fit on one or two lines.
export const labelSize = (name: string) => (name.length > 14 ? 15 : name.length > 9 ? 18 : name.length > 6 ? 20 : 23);

export const notebookOf = (n: Note) => (n.notebook || "").trim() || LOOSE;

export function groupNotebooks(notes: Note[]): Notebook[] {
  const names = notebookNames(notes);
  const map = new Map<string, Note[]>();
  for (const n of notes) {
    const k = notebookOf(n);
    map.set(k, [...(map.get(k) || []), n]);
  }
  return [...map.entries()]
    .map(([name, pages]) => ({
      name,
      pages: pages.sort((a, b) => b.updatedAt - a.updatedAt),
      due: pages.filter((p) => isDue(p)).length,
      updatedAt: Math.max(...pages.map((p) => p.updatedAt)),
      cover: coverFor(name, names),
    }))
    .sort((a, b) => (a.name === LOOSE ? 1 : b.name === LOOSE ? -1 : b.updatedAt - a.updatedAt));
}

export const notebookNames = (notes: Note[]) =>
  [...new Set(notes.map(notebookOf))].filter((n) => n !== LOOSE).sort((a, b) => a.localeCompare(b));

export const notebookHref = (name: string) => `/notebook/${encodeURIComponent(name)}`;

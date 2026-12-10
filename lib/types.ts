// Shared shapes for notes, used by both the API routes and the UI.

export type Theme = "blush" | "sky" | "sage" | "lilac";

export type Block =
  | { type: "section"; title: string }
  | { type: "subsection"; title: string }
  | { type: "bullet"; text: string; kind?: "dot" | "arrow" | "sub" | "star" }
  | { type: "definition"; term: string; meaning: string }
  | { type: "compare"; left: { title: string; items: string[] }; right: { title: string; items: string[] } }
  | { type: "flow"; steps: string[] }
  | { type: "formula"; text: string; caption?: string };

export type QA = { q: string; a: string };

export type Note = {
  id: string;
  title: string;
  emoji: string;
  notebook: string;
  theme: Theme;
  createdAt: number;
  updatedAt: number;
  blocks: Block[];
  gaps: string[];
  questions: QA[];
  transcripts: string[];
  lastRecite?: ReciteResult & { at: number };
};

// What the AI returns when it builds or updates a note.
export type NoteDraft = Pick<Note, "title" | "emoji" | "notebook" | "blocks" | "gaps" | "questions">;

export type ReciteResult = {
  score: number;
  nailed: string[];
  missed: string[];
  wrong: { said: string; correct: string }[];
  tip: string;
};

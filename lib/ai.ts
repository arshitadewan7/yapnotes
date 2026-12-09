import Anthropic from "@anthropic-ai/sdk";
import type { NoteDraft, ReciteResult } from "./types";

// Server-only: talks to Claude. Keys come from environment variables.
let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

const NOTE_STYLE = `You turn someone's spoken explanation into compact, beautiful study notes, like hand-written revision notes.

How the notes should read:
- Short shorthand lines, not sentences. Use the kind of abbreviations students write: "w/", "&", "diff.", "b/c", "→" for leads to / becomes, "≈", "↑" "↓".
- Keep the speaker's own wording and examples wherever they are right. The point is that they learn by explaining, so the note should still sound like them, just cleaned up and organised.
- Group into sections with short headings. Use a definition block for "term: meaning", a compare block when two things are contrasted (e.g. fast vs slow, organic vs inorganic), a flow block for a process or chain of steps, a formula block for equations or reactions.
- Bullet kinds: "dot" normal point, "arrow" a consequence or implication (rendered with →), "sub" a detail under the previous bullet (rendered with ↳), "star" something especially important or exam-worthy.
- Wrap the key term or two in a line with **double asterisks** so it gets highlighted. Do not overdo it.
- Write the note in the same language the person spoke.
- Remove filler ("um", "like", "so basically") and repetition.

Accuracy:
- Only include what the person actually said, corrected where they got it wrong. Do not pad the note with extra content they never mentioned.
- If they said something incorrect, write the correct version in the note and add a gap like "you said X, but actually Y".
- gaps: 1 to 5 short, specific things they missed, got wrong, or should be able to explain next time. Phrase them as prompts ("why does ATP hydrolysis stabilise the filament?").
- questions: 3 to 8 short recall questions with short answers, drawn from the note, for self-testing.`;

const blockSchema = {
  type: "object",
  description:
    "One block of the note. Fields used per type: section/subsection → title; bullet → text, kind; definition → term, meaning; compare → left, right; flow → steps; formula → text, caption.",
  properties: {
    type: { type: "string", enum: ["section", "subsection", "bullet", "definition", "compare", "flow", "formula"] },
    title: { type: "string" },
    text: { type: "string" },
    kind: { type: "string", enum: ["dot", "arrow", "sub", "star"] },
    term: { type: "string" },
    meaning: { type: "string" },
    left: {
      type: "object",
      properties: { title: { type: "string" }, items: { type: "array", items: { type: "string" } } },
      required: ["title", "items"],
    },
    right: {
      type: "object",
      properties: { title: { type: "string" }, items: { type: "array", items: { type: "string" } } },
      required: ["title", "items"],
    },
    steps: { type: "array", items: { type: "string" } },
    caption: { type: "string" },
  },
  required: ["type"],
} as const;

const noteTool = {
  name: "save_note",
  description: "Save the structured study note.",
  input_schema: {
    type: "object" as const,
    properties: {
      title: { type: "string", description: "Short topic title, 1 to 4 words" },
      emoji: { type: "string", description: "One emoji that fits the topic" },
      blocks: { type: "array", items: blockSchema },
      gaps: { type: "array", items: { type: "string" } },
      questions: {
        type: "array",
        items: {
          type: "object",
          properties: { q: { type: "string" }, a: { type: "string" } },
          required: ["q", "a"],
        },
      },
    },
    required: ["title", "emoji", "blocks", "gaps", "questions"],
  },
};

const reciteTool = {
  name: "grade_recital",
  description: "Report how well the recital covered the note.",
  input_schema: {
    type: "object" as const,
    properties: {
      score: { type: "integer", description: "0 to 100, how much of the note's important content was recalled correctly" },
      nailed: { type: "array", items: { type: "string" }, description: "Points they recalled well, short" },
      missed: { type: "array", items: { type: "string" }, description: "Important points from the note they left out, short" },
      wrong: {
        type: "array",
        items: {
          type: "object",
          properties: { said: { type: "string" }, correct: { type: "string" } },
          required: ["said", "correct"],
        },
      },
      tip: { type: "string", description: "One short, encouraging, specific tip for the next attempt" },
    },
    required: ["score", "nailed", "missed", "wrong", "tip"],
  },
};

async function callTool<T>(system: string, user: string, tool: typeof noteTool | typeof reciteTool): Promise<T> {
  const res = await anthropic().messages.create({
    model: MODEL,
    max_tokens: 8000,
    system,
    tools: [tool],
    tool_choice: { type: "tool", name: tool.name },
    messages: [{ role: "user", content: user }],
  });
  const block = res.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") throw new Error("The AI did not return a note");
  return block.input as T;
}

export async function buildNote(transcript: string, existing?: NoteDraft): Promise<NoteDraft> {
  if (existing) {
    return callTool<NoteDraft>(
      NOTE_STYLE,
      `Here is my existing note as JSON:\n${JSON.stringify(existing)}\n\nI just explained more about this topic out loud. Merge what I said into the note: add new points in the right sections, fix anything I corrected, keep everything still valid. Update the gaps (drop ones I've now covered) and the questions.\n\nWhat I said:\n"""${transcript}"""`,
      noteTool,
    );
  }
  return callTool<NoteDraft>(
    NOTE_STYLE,
    `I just explained this topic out loud while learning it. Turn it into my study note.\n\nWhat I said:\n"""${transcript}"""`,
    noteTool,
  );
}

export async function gradeRecital(note: NoteDraft, transcript: string): Promise<ReciteResult> {
  return callTool<ReciteResult>(
    `You are a kind but honest study partner. The learner is trying to memorise a note by reciting it from memory. Compare what they said with the note. Judge meaning, not exact wording. Keep every item short (a few words to one line). Reply in the language of the note.`,
    `The note (JSON):\n${JSON.stringify({ title: note.title, blocks: note.blocks })}\n\nMy recital from memory:\n"""${transcript}"""`,
    reciteTool,
  );
}

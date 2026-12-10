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

// JSON schemas for the two kinds of answer. Every object is closed
// (additionalProperties: false) so the model can't invent fields.
const str = { type: "string" };
const strList = { type: "array", items: str };
const column = {
  type: "object",
  properties: { title: str, items: strList },
  required: ["title", "items"],
  additionalProperties: false,
};

const blockSchema = {
  type: "object",
  description:
    "One block of the note. Fields used per type: section/subsection: title. bullet: text, kind. definition: term, meaning. compare: left, right. flow: steps. formula: text, caption.",
  properties: {
    type: { type: "string", enum: ["section", "subsection", "bullet", "definition", "compare", "flow", "formula"] },
    title: str,
    text: str,
    kind: { type: "string", enum: ["dot", "arrow", "sub", "star"] },
    term: str,
    meaning: str,
    left: column,
    right: column,
    steps: strList,
    caption: str,
  },
  required: ["type"],
  additionalProperties: false,
};

const noteSchema = {
  type: "object",
  properties: {
    title: { type: "string", description: "Short topic title, 1 to 4 words" },
    emoji: { type: "string", description: "One emoji that fits the topic" },
    notebook: {
      type: "string",
      description: "The subject notebook this page belongs in, 1 to 2 words, e.g. Biology, AI, Economics",
    },
    blocks: { type: "array", items: blockSchema },
    gaps: strList,
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: { q: str, a: str },
        required: ["q", "a"],
        additionalProperties: false,
      },
    },
  },
  required: ["title", "emoji", "notebook", "blocks", "gaps", "questions"],
  additionalProperties: false,
};

const reciteSchema = {
  type: "object",
  properties: {
    score: { type: "integer", description: "0 to 100, how much of the note's important content was recalled correctly" },
    nailed: { ...strList, description: "Points they recalled well, short" },
    missed: { ...strList, description: "Important points from the note they left out, short" },
    wrong: {
      type: "array",
      items: {
        type: "object",
        properties: { said: str, correct: str },
        required: ["said", "correct"],
        additionalProperties: false,
      },
    },
    tip: { type: "string", description: "One short, encouraging, specific tip for the next attempt" },
  },
  required: ["score", "nailed", "missed", "wrong", "tip"],
  additionalProperties: false,
};

function parseJSON<T>(text: string): T {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The AI didn't send back a note. Try again.");
  return JSON.parse(text.slice(start, end + 1)) as T;
}

function textOf(res: Anthropic.Message) {
  return res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

// Ask for JSON matching the schema. Uses structured outputs; if the model
// doesn't support them, falls back to asking for plain JSON and parsing it.
async function callJSON<T>(system: string, user: string, schema: object): Promise<T> {
  try {
    const res = await anthropic().messages.create({
      model: MODEL,
      max_tokens: 8000,
      system,
      messages: [{ role: "user", content: user }],
      output_config: { format: { type: "json_schema", schema: schema as Record<string, unknown> } },
    });
    return parseJSON<T>(textOf(res));
  } catch (err) {
    if (!(err instanceof Anthropic.BadRequestError)) throw err;
    const res = await anthropic().messages.create({
      model: MODEL,
      max_tokens: 8000,
      system: `${system}\n\nReply with only a JSON object (no prose, no code fences) matching this JSON schema:\n${JSON.stringify(schema)}`,
      messages: [{ role: "user", content: user }],
    });
    return parseJSON<T>(textOf(res));
  }
}

// Tidy what comes back so the app never trips over a missing field.
function cleanNote(n: NoteDraft): NoteDraft {
  return {
    title: n.title || "Untitled",
    emoji: n.emoji || "📝",
    notebook: (n.notebook || "").trim(),
    blocks: Array.isArray(n.blocks) ? n.blocks : [],
    gaps: Array.isArray(n.gaps) ? n.gaps : [],
    questions: Array.isArray(n.questions) ? n.questions.filter((q) => q && q.q && q.a) : [],
  };
}

export async function buildNote(transcript: string, existing?: NoteDraft, notebooks: string[] = []): Promise<NoteDraft> {
  const shelf = notebooks.length
    ? `\n\nMy existing notebooks: ${notebooks.map((n) => `"${n}"`).join(", ")}. For "notebook", use one of these exact names if the topic fits; only make up a new subject name if none fit.`
    : `\n\nFor "notebook", name the broad subject (e.g. Biology, AI, Economics).`;
  const user = existing
    ? `Here is my existing note as JSON:\n${JSON.stringify(existing)}\n\nI just explained more about this topic out loud. Merge what I said into the note: add new points in the right sections, fix anything I corrected, keep everything still valid. Update the gaps (drop ones I've now covered) and the questions.\n\nWhat I said:\n"""${transcript}"""`
    : `I just explained this topic out loud while learning it. Turn it into my study note.\n\nWhat I said:\n"""${transcript}"""`;
  const note = cleanNote(await callJSON<NoteDraft>(NOTE_STYLE, user + (existing ? "" : shelf), noteSchema));
  if (existing) note.notebook = existing.notebook; // adding to a page never moves it
  return note;
}

export async function gradeRecital(note: NoteDraft, transcript: string): Promise<ReciteResult> {
  const r = await callJSON<ReciteResult>(
    `You are a kind but honest study partner. The learner is trying to memorise a note by reciting it from memory. Compare what they said with the note. Judge meaning, not exact wording. Keep every item short (a few words to one line). Reply in the language of the note.`,
    `The note (JSON):\n${JSON.stringify({ title: note.title, blocks: note.blocks })}\n\nMy recital from memory:\n"""${transcript}"""`,
    reciteSchema,
  );
  return {
    score: Math.max(0, Math.min(100, Math.round(Number(r.score) || 0))),
    nailed: r.nailed || [],
    missed: r.missed || [],
    wrong: r.wrong || [],
    tip: r.tip || "",
  };
}

import Anthropic from "@anthropic-ai/sdk";
import type { NoteDraft } from "./types";

// Server-only: talks to Claude. Keys come from environment variables.
let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

const NOTE_STYLE = `You make notes for someone who is reading study material out loud (often an answer from ChatGPT, an article or a textbook). You receive a transcript of what they read. Turn it into compact, beautiful notes, like neat hand-written revision notes.

How the notes should read:
- Condense, don't transcribe. Keep the key ideas, definitions, steps, examples and numbers; drop filler, repetition and the "reading aloud" noise (um, okay so, let me read this, page turns).
- Short shorthand lines, not full sentences. Use the abbreviations students write: "w/", "&", "diff.", "b/c", "→" for leads to / becomes, "≈", "↑" "↓".
- Group into sections with short headings. Use a definition block for "term: meaning", a compare block when two things are contrasted, a flow block for a process or chain of steps, a formula block for equations or reactions.
- Bullet kinds: "dot" normal point, "arrow" a consequence or implication (rendered with →), "sub" a detail under the previous bullet (rendered with ↳), "star" something especially important.
- Wrap the key term or two in a line with **double asterisks** so it gets highlighted. Don't overdo it.
- Write in the same language as the material.

Accuracy:
- Only note what was actually read. Don't add outside facts or opinions.
- If a word was clearly mis-heard by the transcription (e.g. "act in" for "actin"), write the right word.`;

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
  },
  required: ["title", "emoji", "notebook", "blocks"],
  additionalProperties: false,
};

// When adding to a page, only the new blocks come back; they go at the end.
const moreSchema = {
  type: "object",
  properties: { blocks: { type: "array", items: blockSchema } },
  required: ["blocks"],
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
function cleanBlocks(blocks: unknown): NoteDraft["blocks"] {
  return Array.isArray(blocks) ? blocks.filter((b) => b && typeof b === "object" && "type" in b) : [];
}

export async function buildNote(transcript: string, existing?: NoteDraft, notebooks: string[] = []): Promise<NoteDraft> {
  if (existing) {
    // Keep going on an existing page: notes for the new part only, added at the end.
    const recent = existing.blocks.slice(-40);
    const more = await callJSON<{ blocks: NoteDraft["blocks"] }>(
      NOTE_STYLE,
      `I'm continuing to read about "${existing.title}". Here are the notes so far (JSON, most recent part):\n${JSON.stringify(recent)}\n\nMake notes for ONLY what I just read below, to be added at the end of the page. Don't repeat anything already in the notes. Start with a new section block only if this moves to a new subtopic; if it continues the last section, carry on without a heading.\n\nWhat I just read out loud:\n"""${transcript}"""`,
      moreSchema,
    );
    return { ...existing, blocks: [...existing.blocks, ...cleanBlocks(more.blocks)] };
  }

  const shelf = notebooks.length
    ? `\n\nMy existing notebooks: ${notebooks.map((n) => `"${n}"`).join(", ")}. For "notebook", use one of these exact names if the topic fits; only make up a new subject name if none fit.`
    : `\n\nFor "notebook", name the broad subject (e.g. Biology, AI, Economics).`;
  const n = await callJSON<NoteDraft>(
    NOTE_STYLE,
    `Here's what I just read out loud. Make my notes.${shelf}\n\nWhat I read:\n"""${transcript}"""`,
    noteSchema,
  );
  return {
    title: n.title || "Untitled",
    emoji: n.emoji || "📝",
    notebook: (n.notebook || "").trim(),
    blocks: cleanBlocks(n.blocks),
    gaps: [],
    questions: [],
  };
}

import OpenAI from "openai";
import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const denied = await requireUser(req);
  if (denied) return denied;
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    const hint = String(form.get("hint") || "");
    if (!(audio instanceof File) || audio.size === 0) {
      return NextResponse.json({ error: "No audio received" }, { status: 400 });
    }
    if (audio.size > 4_300_000) {
      return NextResponse.json(
        { error: "That recording is too long to upload in one go. Try splitting it into shorter yaps." },
        { status: 413 },
      );
    }
    const openai = new OpenAI();
    const result = await openai.audio.transcriptions.create({
      file: audio,
      model: process.env.TRANSCRIBE_MODEL || "gpt-4o-transcribe",
      // A topic hint helps with technical words (e.g. "actin polymerisation").
      ...(hint ? { prompt: `Topic: ${hint}` } : {}),
    });
    return NextResponse.json({ text: result.text.trim() });
  } catch (err) {
    return errorResponse(err);
  }
}

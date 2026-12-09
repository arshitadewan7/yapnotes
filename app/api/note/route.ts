import { NextResponse } from "next/server";
import { buildNote } from "@/lib/ai";
import { checkPasscode, errorResponse } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const denied = checkPasscode(req);
  if (denied) return denied;
  try {
    const { transcript, existing } = await req.json();
    if (!transcript || typeof transcript !== "string") {
      return NextResponse.json({ error: "Nothing to turn into a note" }, { status: 400 });
    }
    const draft = await buildNote(transcript, existing);
    return NextResponse.json(draft);
  } catch (err) {
    return errorResponse(err);
  }
}

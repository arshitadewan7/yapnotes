import { NextResponse } from "next/server";
import { buildNote } from "@/lib/ai";
import { errorResponse, requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const denied = await requireUser(req);
  if (denied) return denied;
  try {
    const { transcript, existing, notebooks } = await req.json();
    if (!transcript || typeof transcript !== "string") {
      return NextResponse.json({ error: "Nothing to turn into a note" }, { status: 400 });
    }
    const draft = await buildNote(transcript, existing, Array.isArray(notebooks) ? notebooks.slice(0, 50) : []);
    return NextResponse.json(draft);
  } catch (err) {
    return errorResponse(err);
  }
}

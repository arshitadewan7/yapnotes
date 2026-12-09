import { NextResponse } from "next/server";
import { gradeRecital } from "@/lib/ai";
import { errorResponse, requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const denied = await requireUser(req);
  if (denied) return denied;
  try {
    const { note, transcript } = await req.json();
    if (!note || !transcript) {
      return NextResponse.json({ error: "Missing note or recital" }, { status: 400 });
    }
    return NextResponse.json(await gradeRecital(note, transcript));
  } catch (err) {
    return errorResponse(err);
  }
}

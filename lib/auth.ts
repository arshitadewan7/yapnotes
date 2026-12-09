import { NextResponse } from "next/server";

// The API routes spend your OpenAI and Anthropic credit, so once the app is
// online they are locked behind a passcode only you know (APP_PASSCODE).
export function checkPasscode(req: Request): NextResponse | null {
  const expected = process.env.APP_PASSCODE;
  if (!expected) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "Set APP_PASSCODE on the server first." }, { status: 500 });
    }
    return null; // local dev without a passcode is fine
  }
  if (req.headers.get("x-passcode") !== expected) {
    return NextResponse.json({ error: "Wrong passcode" }, { status: 401 });
  }
  return null;
}

export function errorResponse(err: unknown) {
  console.error(err);
  const message = err instanceof Error ? err.message : "Something went wrong";
  return NextResponse.json({ error: message }, { status: 500 });
}

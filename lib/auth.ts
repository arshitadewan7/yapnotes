import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabase";

// The API routes spend your OpenAI and Anthropic credit, so they only work
// for a signed-in account, and (when ALLOWED_EMAIL is set) only for yours.
export async function requireUser(req: Request): Promise<NextResponse | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Please sign in again" }, { status: 401 });

  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return NextResponse.json({ error: "Please sign in again" }, { status: 401 });

  const allowed = process.env.ALLOWED_EMAIL?.toLowerCase().split(",").map((e) => e.trim());
  if (!allowed?.length || !allowed[0]) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "Set ALLOWED_EMAIL on the server first." }, { status: 500 });
    }
    return null;
  }
  if (!allowed.includes((data.user.email || "").toLowerCase())) {
    return NextResponse.json({ error: "This account isn't allowed to use yapnotes" }, { status: 403 });
  }
  return null;
}

export function errorResponse(err: unknown) {
  console.error(err);
  const message = err instanceof Error ? err.message : "Something went wrong";
  return NextResponse.json({ error: message }, { status: 500 });
}

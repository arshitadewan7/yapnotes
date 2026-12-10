"use client";
import { supabase } from "./supabase";
import type { NoteDraft, ReciteResult } from "./types";

async function call<T>(path: string, init: RequestInit): Promise<T> {
  const { data: auth } = await supabase().auth.getSession();
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      signal: AbortSignal.timeout(170_000),
      headers: { ...(init.headers || {}), authorization: `Bearer ${auth.session?.access_token || ""}` },
    });
  } catch (e) {
    // Safari says "Load failed", Chrome "Failed to fetch": the connection dropped.
    if (e instanceof DOMException && e.name === "TimeoutError") {
      throw new Error("That took too long. Your recording is saved here, so tap Try again.");
    }
    throw new Error(
      "Lost the connection to yapnotes. Keep the app open while it works (switching apps can cut it off), then tap Try again.",
    );
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 413) throw new Error("That recording is too long to upload in one go. Try splitting it into shorter yaps.");
  if (!res.ok) throw new Error(data.error || `Something went wrong on the server (${res.status}). Tap Try again.`);
  return data as T;
}

export async function transcribe(audio: Blob, hint = ""): Promise<string> {
  const ext = audio.type.includes("mp4") ? "m4a" : audio.type.includes("ogg") ? "ogg" : "webm";
  const form = new FormData();
  form.append("audio", audio, `yap.${ext}`);
  if (hint) form.append("hint", hint);
  const { text } = await call<{ text: string }>("/api/transcribe", { method: "POST", body: form });
  return text;
}

export function makeNote(transcript: string, existing?: NoteDraft, notebooks: string[] = []) {
  return call<NoteDraft>("/api/note", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ transcript, existing, notebooks }),
  });
}

export function grade(note: NoteDraft, transcript: string) {
  return call<ReciteResult>("/api/recite", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ note, transcript }),
  });
}

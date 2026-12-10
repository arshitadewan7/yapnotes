"use client";
import { supabase } from "./supabase";
import type { NoteDraft, ReciteResult } from "./types";

async function call<T>(path: string, init: RequestInit): Promise<T> {
  const { data: auth } = await supabase().auth.getSession();
  const res = await fetch(path, {
    ...init,
    headers: { ...(init.headers || {}), authorization: `Bearer ${auth.session?.access_token || ""}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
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

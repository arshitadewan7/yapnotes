"use client";
import { useEffect, useState } from "react";
import { transcribe } from "@/lib/api";
import { useRecorder } from "@/lib/useRecorder";

type Mode = "new" | "add" | "recite";

// Nudges that rotate while you talk, so the explanation covers what matters.
const PROMPTS: Record<Mode, string[]> = {
  new: [
    "start with <b>what it is</b>",
    "now say <b>why it matters</b>",
    "give an <b>example</b>",
    "how is it <b>different</b> from something similar?",
    "what's the bit people <b>get wrong</b>?",
    "sum it up in <b>one line</b>",
  ],
  add: [
    "what's the <b>new bit</b>?",
    "anything you'd <b>correct</b>?",
    "give an <b>example</b>",
    "how does it <b>connect</b> to what's there?",
  ],
  recite: [
    "start with the <b>big idea</b>",
    "walk through the <b>steps</b>",
    "say the <b>key terms</b> and what they mean",
    "any <b>comparisons</b>?",
    "not sure? <b>guess</b>, it still helps",
  ],
};

const BUSY: Record<Mode, string> = {
  new: "writing up your page",
  add: "adding it to your page",
  recite: "marking your recital",
};

const BARS = 32;

function mmss(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function YapSheet({
  mode,
  topic,
  onClose,
  onTranscript,
}: {
  mode: Mode;
  topic?: string;
  onClose: () => void;
  // Called with what you said; does the AI step and resolves when finished.
  onTranscript: (text: string) => Promise<void>;
}) {
  const rec = useRecorder();
  const [hint, setHint] = useState(topic || "");
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [bars, setBars] = useState<number[]>(() => Array(BARS).fill(0));
  const [promptIdx, setPromptIdx] = useState(0);

  // Waveform: keep the last few mic levels.
  useEffect(() => {
    if (!rec.recording) return;
    setBars((b) => [...b.slice(1), rec.level]);
  }, [rec.level, rec.recording]);

  // Rotate the nudge every 8 seconds while recording.
  useEffect(() => {
    if (!rec.recording) return;
    const t = setInterval(() => setPromptIdx((i) => (i + 1) % PROMPTS[mode].length), 8000);
    return () => clearInterval(t);
  }, [rec.recording, mode]);

  async function finish(text: string) {
    if (!text.trim()) {
      setError("Nothing came through. Try again a little closer to the mic.");
      setBusy(null);
      return;
    }
    setBusy(BUSY[mode]);
    try {
      await onTranscript(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setBusy(null);
    }
  }

  async function toggle() {
    setError("");
    if (!rec.recording) {
      setPromptIdx(0);
      await rec.start();
      return;
    }
    const blob = await rec.stop();
    setBars(Array(BARS).fill(0));
    if (!blob) return finish("");
    setBusy("listening back");
    try {
      await finish(await transcribe(blob, hint));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't turn that into text. Try again.");
      setBusy(null);
    }
  }

  const title =
    mode === "new" ? (
      "teach it back"
    ) : mode === "add" ? (
      <>
        add to <span className="sheet-topic">{topic}</span>
      </>
    ) : (
      <>
        recite <span className="sheet-topic">{topic}</span>
      </>
    );

  const sub =
    mode === "new"
      ? "Explain what you just learned like you're teaching a friend. Messy is fine, the notes come out tidy."
      : mode === "add"
        ? "Say the next part, or correct something. It slots into the right place on your page."
        : "No peeking. Say everything you remember, and you'll see what you missed.";

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Record">
      <div className="sheet-top">
        <button className="btn-text" onClick={onClose} disabled={!!busy || rec.recording}>
          Cancel
        </button>
        {!busy && !rec.recording && !typing && (
          <button className="btn-text" onClick={() => setTyping(true)}>
            Type instead
          </button>
        )}
      </div>

      <div className="sheet-body">
        <h2 className="sheet-title">{title}</h2>
        <p className="sheet-hint">{sub}</p>

        {busy ? (
          <div className="busy" aria-live="polite">
            <svg className="scribble" viewBox="0 0 140 46" fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round">
              <path d="M4 30c10-18 18-18 20 0s10 18 18-2 14-20 18 0 12 16 18-4 12-16 16 2 10 14 16-2 10-14 14 2 8 8 12 2" />
            </svg>
            <p style={{ margin: 0 }}>{busy}…</p>
          </div>
        ) : typing ? (
          <div className="typed">
            <textarea
              autoFocus
              aria-label="Type your explanation"
              placeholder="type it like you'd say it…"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
            <button className="btn btn-ink" onClick={() => finish(typed)} disabled={!typed.trim()}>
              {mode === "recite" ? "Mark my recital" : "Make my page"}
            </button>
          </div>
        ) : (
          <>
            {mode === "new" && !rec.recording && (
              <div>
                <label className="topic-label" htmlFor="topic">
                  Topic <span style={{ color: "var(--pencil)", fontWeight: 500 }}>(optional, helps with tricky words)</span>
                </label>
                <input
                  id="topic"
                  className="topic-input"
                  placeholder="e.g. actin polymerisation"
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                />
              </div>
            )}
            <div className="stage">
              <div className={`wave ${rec.recording ? "" : "idle"}`} aria-hidden="true">
                {bars.map((v, i) => (
                  <span key={i} style={{ height: `${6 + v * 64}px` }} />
                ))}
              </div>
              <p className="timer">{rec.recording ? mmss(rec.seconds) : ""}</p>
              <button
                className={`rec-btn ${rec.recording ? "on" : ""}`}
                onClick={toggle}
                aria-label={rec.recording ? "Stop and make my page" : "Start recording"}
              >
                <i />
              </button>
              <p
                key={rec.recording ? promptIdx : "idle"}
                className="prompt"
                dangerouslySetInnerHTML={{
                  __html: rec.recording ? PROMPTS[mode][promptIdx] : "tap the red button and <b>start talking</b>",
                }}
              />
            </div>
          </>
        )}

        {(error || rec.error) && <p className="error">{error || rec.error}</p>}
      </div>
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import { transcribe } from "@/lib/api";
import { useRecorder } from "@/lib/useRecorder";

type Mode = "new" | "add" | "recite";

// Nudges that rotate while you talk, so the explanation covers what matters.
const PROMPTS: Record<Mode, string[]> = {
  new: [
    "Start with <b>what it is</b>",
    "Now say <b>why it matters</b>",
    "Give an <b>example</b>",
    "How is it <b>different</b> from something similar?",
    "What's the bit people <b>get wrong</b>?",
    "Sum it up in <b>one line</b>",
  ],
  add: [
    "What's the <b>new bit</b>?",
    "Anything you'd <b>correct</b>?",
    "Give an <b>example</b>",
    "How does it <b>connect</b> to what's there?",
  ],
  recite: [
    "Start with the <b>big idea</b>",
    "Walk through the <b>steps</b>",
    "Say the <b>key terms</b> and what they mean",
    "Any <b>comparisons</b>?",
    "Not sure? <b>guess</b>, it still helps",
  ],
};

const BUSY: Record<Mode, string> = {
  new: "Writing up your page",
  add: "Adding it to your page",
  recite: "Marking your recital",
};

const BARS = 32;

function mmss(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Camcorder-style timecode, e.g. 00:01:07
function timecode(s: number) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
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
    setBusy("Listening back");
    try {
      await finish(await transcribe(blob, hint));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't turn that into text. Try again.");
      setBusy(null);
    }
  }

  const title =
    mode === "new" ? (
      "Teach it back."
    ) : mode === "add" ? (
      <>
        Add to <span className="topic">{topic}</span>
      </>
    ) : (
      <>
        Recite <span className="topic">{topic}</span>
      </>
    );

  const sub =
    mode === "new"
      ? "Explain what you just learned like you're teaching a friend. Messy is fine. The page comes out tidy."
      : mode === "add"
        ? "Say the next part, or correct something. It slots into the right place on your page."
        : "No peeking. Say everything you remember and see what you missed.";

  return (
    <div className="booth" role="dialog" aria-modal="true" aria-label="Record">
      <div className="booth-top">
        {!rec.recording && (
          <button onClick={onClose} disabled={!!busy}>
            Cancel
          </button>
        )}
        {rec.recording && (
          <span className="rec-tag" aria-live="polite">
            <i /> REC
          </span>
        )}
        {rec.recording && <span className="tc">{timecode(rec.seconds)}</span>}
        {!busy && !rec.recording && !typing && <button onClick={() => setTyping(true)}>Type instead</button>}
      </div>

      <div className="booth-body">
        <h2>{title}</h2>
        <p className="booth-sub">{sub}</p>

        {busy ? (
          <div className="busy" aria-live="polite">
            <div className="loader" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <p>{busy}…</p>
            <small>Usually takes 10 to 20 seconds.</small>
          </div>
        ) : typing ? (
          <div className="typed">
            <textarea
              autoFocus
              aria-label="Type your explanation"
              placeholder="Type it the way you'd say it…"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
            <button className="btn" onClick={() => finish(typed)} disabled={!typed.trim()}>
              {mode === "recite" ? "Mark my recital" : "Make my page"}
            </button>
          </div>
        ) : (
          <>
            {mode === "new" && !rec.recording && (
              <div>
                <label htmlFor="topic">
                  Topic <span>(optional, helps with tricky words)</span>
                </label>
                <input id="topic" placeholder="e.g. actin polymerisation" value={hint} onChange={(e) => setHint(e.target.value)} />
              </div>
            )}
            <div className="stage">
              <div className={`wave ${rec.recording ? "" : "idle"}`} aria-hidden="true">
                {bars.map((v, i) => (
                  <span key={i} style={{ height: `${6 + v * 68}px` }} />
                ))}
              </div>
              <p className="timer">{rec.recording ? `${mmss(rec.seconds)} recorded` : ""}</p>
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
                  __html: rec.recording ? PROMPTS[mode][promptIdx] : "Tap to start, <b>tap again</b> when you're done",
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

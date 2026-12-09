"use client";
import { useState } from "react";
import { transcribe } from "@/lib/api";
import { useRecorder } from "@/lib/useRecorder";

type Mode = "new" | "add" | "recite";

const COPY: Record<Mode, { title: string; hint: string; busy: string }> = {
  new: {
    title: "teach it back",
    hint: "explain what you just learned, like you're teaching a friend. messy is fine.",
    busy: "making it pretty",
  },
  add: {
    title: "add more",
    hint: "say the next bit, or correct something. it'll slot into the note.",
    busy: "updating your note",
  },
  recite: {
    title: "recite from memory",
    hint: "no peeking. say everything you remember about this topic.",
    busy: "checking what you remembered",
  },
};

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
  // Called with what you said; should do the AI step and resolve when finished.
  onTranscript: (text: string) => Promise<void>;
}) {
  const rec = useRecorder();
  const [hint, setHint] = useState(topic || "");
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [stage, setStage] = useState<"idle" | "listening" | "busy">("idle");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const copy = COPY[mode];

  async function finish(text: string) {
    if (!text.trim()) {
      setError("I didn't catch anything. Try again a bit closer to the mic?");
      setStage("idle");
      return;
    }
    setStatus(copy.busy);
    try {
      await onTranscript(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setStage("idle");
    }
  }

  async function toggle() {
    setError("");
    if (!rec.recording) {
      await rec.start();
      setStage("listening");
      return;
    }
    const blob = await rec.stop();
    setStage("busy");
    if (!blob) return finish("");
    try {
      setStatus("listening back");
      const text = await transcribe(blob, hint);
      await finish(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't transcribe that");
      setStage("idle");
    }
  }

  const scale = 1 + rec.level * 0.35;

  return (
    <div className="sheet" role="dialog" aria-modal="true">
      <div className="sheet-top">
        <button className="ghost" onClick={onClose} disabled={stage === "busy"}>
          cancel
        </button>
      </div>

      <div className="sheet-body">
        <h2 className="sheet-title">{copy.title}</h2>
        {topic && mode !== "new" && <p className="sheet-topic">{topic}</p>}
        <p className="sheet-hint">{copy.hint}</p>

        {mode === "new" && stage === "idle" && (
          <input
            className="topic-input"
            placeholder="topic (optional, helps with tricky words)"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
          />
        )}

        {stage === "busy" ? (
          <div className="busy">
            <div className="dots">
              <span />
              <span />
              <span />
            </div>
            <p>{status}…</p>
          </div>
        ) : typing ? (
          <div className="typed">
            <textarea
              autoFocus
              placeholder="type it out instead…"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
            <button
              className="primary"
              onClick={() => {
                setStage("busy");
                finish(typed);
              }}
            >
              done
            </button>
          </div>
        ) : (
          <>
            <button
              className={`mic ${rec.recording ? "on" : ""}`}
              onClick={toggle}
              aria-label={rec.recording ? "Stop recording" : "Start recording"}
            >
              <span className="mic-ring" style={{ transform: `scale(${scale})` }} />
              <span className="mic-core">{rec.recording ? <span className="stop" /> : <MicIcon />}</span>
            </button>
            <p className="mic-label">{rec.recording ? `${mmss(rec.seconds)} · tap to finish` : "tap to start yapping"}</p>
            {!rec.recording && (
              <button className="link" onClick={() => setTyping(true)}>
                or type it
              </button>
            )}
          </>
        )}

        {(error || rec.error) && <p className="error">{error || rec.error}</p>}
      </div>
    </div>
  );
}

function MicIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

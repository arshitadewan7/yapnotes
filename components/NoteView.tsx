import { Fragment, type ReactNode } from "react";
import type { Block, Note } from "@/lib/types";

// Turns **term** into a highlighted term and -> into a proper arrow.
function inline(text: string): ReactNode {
  const clean = text.replace(/->/g, "→").replace(/<-/g, "←");
  const parts = clean.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <mark key={i} className="hl">
        {p.slice(2, -2)}
      </mark>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    ),
  );
}

// Chemistry-style subscripts for formulas: C12H22O11 → C₁₂H₂₂O₁₁, H2O → H₂O.
function formula(text: string): ReactNode {
  const clean = text.replace(/->/g, "→");
  const parts = clean.split(/(?<=[A-Za-z)\]])(\d+)/g);
  return parts.map((p, i) => (i % 2 === 1 ? <sub key={i}>{p}</sub> : <Fragment key={i}>{p}</Fragment>));
}

const MARKS = { dot: "•", arrow: "→", sub: "↳", star: "✱" } as const;

function BlockView({ block, n }: { block: Block; n: number }) {
  switch (block.type) {
    case "section":
      return (
        <h2 className="n-section">
          <span>
            <i className="n-num">{n}. </i>
            {block.title}
          </span>
        </h2>
      );
    case "subsection":
      return <h3 className="n-subsection">{inline(block.title)}</h3>;
    case "bullet": {
      const kind = block.kind || "dot";
      return (
        <p className={`n-bullet n-${kind}`}>
          <span className="n-mark">{MARKS[kind]}</span>
          <span>{inline(block.text)}</span>
        </p>
      );
    }
    case "definition":
      return (
        <p className="n-bullet n-def">
          <span className="n-mark">•</span>
          <span>
            <b className="n-term">{block.term}</b>
            <span className="n-colon">: </span>
            {inline(block.meaning)}
          </span>
        </p>
      );
    case "compare":
      return (
        <div className="n-compare">
          {[block.left, block.right].map((col, i) => (
            <div key={i}>
              <h4>{col.title}</h4>
              {col.items.map((it, j) => (
                <p key={j} className="n-bullet n-dot">
                  <span className="n-mark">·</span>
                  <span>{inline(it)}</span>
                </p>
              ))}
            </div>
          ))}
        </div>
      );
    case "flow":
      return (
        <div className="n-flow">
          {block.steps.map((s, i) => (
            <span key={i} className="n-chev">
              {inline(s)}
            </span>
          ))}
        </div>
      );
    case "formula":
      return (
        <div className="n-formula">
          <div>{formula(block.text)}</div>
          {block.caption && <small>{inline(block.caption)}</small>}
        </div>
      );
  }
}

export default function NoteView({ note }: { note: Pick<Note, "title" | "blocks" | "theme" | "emoji" | "lastRecite"> }) {
  let section = 0;
  return (
    <article className={`paper theme-${note.theme}`}>
      <span className="tape" />
      {note.lastRecite && (
        <span className="grade" aria-label={`Last recall ${note.lastRecite.score}%`}>
          {note.lastRecite.score}
        </span>
      )}
      <h1 className="n-title">{note.title}</h1>
      {note.blocks.map((b, i) => {
        if (b.type === "section") section += 1;
        return <BlockView key={i} block={b} n={section} />;
      })}
    </article>
  );
}

import Link from "next/link";
import type { CSSProperties } from "react";
import { labelSize, notebookHref, type Notebook } from "@/lib/notebooks";
import { dueText, isDue } from "@/lib/review";
import type { Block, Note } from "@/lib/types";

// A few lines of a page for its preview.
export function previewLines(blocks: Block[]) {
  const out: string[] = [];
  for (const b of blocks) {
    if (b.type === "bullet") out.push(b.text);
    else if (b.type === "definition") out.push(`${b.term}: ${b.meaning}`);
    else if (b.type === "flow") out.push(b.steps.join(" → "));
    if (out.length >= 6) break;
  }
  return out.map((l) => l.replace(/\*\*/g, "").replace(/->/g, "→"));
}

// A notebook on the shelf: a cover with a handwritten label and an elastic band.
export function NotebookCover({ nb }: { nb: Notebook }) {
  const style = { "--nb-paper": nb.cover.paper, "--nb-spine": nb.cover.spine, "--nb-ink": nb.cover.ink } as CSSProperties;
  return (
    <Link href={notebookHref(nb.name)} className="nb" style={style} aria-label={`${nb.name}, ${nb.pages.length} pages`}>
      <div className="nb-cover">
        <span className="nb-band" />
        <div className="nb-label">
          <b style={{ fontSize: labelSize(nb.name) }}>{nb.name}</b>
        </div>
        {nb.due > 0 && <span className="nb-flag">{nb.due} to recite</span>}
      </div>
      <p className="nb-meta">
        {nb.pages.length} {nb.pages.length === 1 ? "page" : "pages"}
      </p>
    </Link>
  );
}

// A page inside a notebook: a mini sheet with its first few lines.
export function PageCard({ n }: { n: Note }) {
  const dueNow = isDue(n);
  return (
    <Link href={`/note/${n.id}`} className={`item theme-${n.theme}`}>
      <div className="sheet-mini">
        <span className="tape" />
        <div className="lines">
          <h3>{n.title}</h3>
          <ul>
            {previewLines(n.blocks).map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
        {n.lastRecite && (
          <span className="grade" aria-label={`Last recall ${n.lastRecite.score}%`}>
            {n.lastRecite.score}
          </span>
        )}
      </div>
      <div className="item-info">
        <b>
          {n.emoji} {n.title}
        </b>
        <span className={`pill ${dueNow ? "due" : ""}`}>{dueNow ? "Ready to recite" : dueText(n).replace(/^recite/, "Recite")}</span>
      </div>
    </Link>
  );
}

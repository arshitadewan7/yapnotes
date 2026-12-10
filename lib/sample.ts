import type { NoteDraft } from "./types";

// An example note so you can see the style before your API keys are set up.
export const SAMPLE: NoteDraft & { transcript: string } = {
  title: "Actin",
  emoji: "🧬",
  notebook: "Biology",
  transcript:
    "Actin is a globular protein that assembles into filaments. G-actin is the single globular form and F-actin is the filament form...",
  blocks: [
    { type: "section", title: "Actin structure" },
    { type: "bullet", kind: "dot", text: "individ. actin protein: globular, assembles into **filaments**" },
    { type: "bullet", kind: "arrow", text: "globular structure unstable → dynamic, interacts w/ other proteins & water" },
    { type: "definition", term: "G-actin", meaning: "globular, single monomer" },
    { type: "definition", term: "F-actin", meaning: "filamentous; behave diff. & diff. functions" },
    { type: "section", title: "Polymerization" },
    {
      type: "compare",
      left: { title: "+ end", items: ["barbed end", "fast-growing", "more dynamic"] },
      right: { title: "- end", items: ["pointed end", "slow-growing", "less dynamic"] },
    },
    { type: "flow", steps: ["monomers", "random assoc.", "oligomers", "stable nucleus", "rapid polym."] },
    { type: "bullet", kind: "dot", text: "polymerized by hydrolyzing **ATP** → stabilizes diff. conf." },
    { type: "bullet", kind: "sub", text: "nucleation = rate-limiting step / kinetic barrier" },
    { type: "bullet", kind: "star", text: "steady state: rate on = rate off (G-actin = Cc)" },
    { type: "subsection", title: "ATP hydrolysis" },
    { type: "formula", text: "ATP + H2O -> ADP + Pi", caption: "happens after the subunit joins the filament" },
  ],
  gaps: [],
  questions: [],
};

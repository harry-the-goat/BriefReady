import { nid, type Analysis, type Deliverable, type Finding, type Question } from "./analyzer";

export type SectionId =
  | "overview"
  | "objectives"
  | "confirmed"
  | "functional"
  | "constraints"
  | "timeline"
  | "pending";

/*
 * Tone says where a line came from:
 * confirmed: stated in the request
 * unclear:   stated, but the wording is vague
 * missing:   not in the request at all
 * inferred:  our guess from the wording, labelled as such
 * open:      a blank for the team to fill in
 * team:      written or edited by the team
 */
export type Tone = "confirmed" | "unclear" | "missing" | "inferred" | "open" | "team";

export interface Block {
  id: string;
  text: string;
  tone: Tone;
  label?: string;
  prompt?: string; // shown when the line is empty
  sourceId?: string; // finding id for the evidence reference
}

export interface DocSection {
  id: SectionId;
  blocks: Block[];
}

export const SECTION_TITLES: Record<SectionId, string> = {
  overview: "Project overview",
  objectives: "Objectives",
  confirmed: "Confirmed requirements",
  functional: "Functional requirements",
  constraints: "Constraints and budget",
  timeline: "Timeline and milestones",
  pending: "Pending decisions",
};

export const TONE_LABEL: Record<Tone, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
  inferred: "Inferred, not stated",
  open: "Open",
  team: "Added by team",
};

export const DELIVERABLE_IDEAS = [
  "SEO requirements",
  "Mobile responsiveness",
  "Contact form emails",
  "Analytics setup",
  "Accessibility (WCAG AA)",
];

export const QUESTION_IDEAS = [
  "Who approves the final design?",
  "Do you need SEO work?",
  "Which browsers and devices matter?",
  "Is there an existing site to migrate?",
];

const TYPE_HINTS: { pattern: RegExp; label: string }[] = [
  { pattern: /\b(website|homepage|landing page|web ?site)\b/i, label: "website" },
  { pattern: /\b(mobile app|ios|android)\b/i, label: "mobile app" },
  { pattern: /\b(shop|store|e-?commerce|shopify|cart|checkout)\b/i, label: "e-commerce store" },
  { pattern: /\b(booking|appointments?|slots?)\b/i, label: "booking system" },
];

export function inferProjectTypes(text: string): string[] {
  return TYPE_HINTS.filter((t) => t.pattern.test(text)).map((t) => t.label);
}

function statedBlock(f: Finding): Block {
  return { id: nid("b"), text: f.quote ?? f.title, tone: "confirmed", sourceId: f.id };
}

function gapBlock(f: Finding): Block {
  return { id: nid("b"), text: "", tone: "missing", label: f.title, prompt: f.detail, sourceId: f.id };
}

function openBlock(prompt: string): Block {
  return { id: nid("b"), text: "", tone: "open", prompt };
}

function inferredBlock(types: string[]): Block {
  return {
    id: nid("b"),
    text: `Likely ${types.join(" and ")}. Inferred from the wording, not stated by the client.`,
    tone: "inferred",
  };
}

function clarifyBlock(f: Finding): Block {
  return { id: nid("b"), text: f.question ?? "", tone: "unclear", label: f.quote, sourceId: f.id };
}

export function buildDocument(text: string, a: Analysis): DocSection[] {
  const types = inferProjectTypes(text);
  const byTopic = (list: Finding[], topic: Finding["topic"]) => list.filter((f) => f.topic === topic);
  const features = byTopic(a.confirmed, "feature");
  const pending = a.unclear.filter((f) => !f.resolved);

  return [
    {
      id: "overview",
      blocks: [
        ...(types.length ? [inferredBlock(types)] : []),
        openBlock("Summarize the project in one or two sentences."),
      ],
    },
    {
      id: "objectives",
      blocks: [openBlock("What outcome should this project achieve?"), ...byTopic(a.missing, "done").map(gapBlock)],
    },
    {
      id: "confirmed",
      blocks: features.length
        ? features.map(statedBlock)
        : [openBlock("Nothing is stated clearly enough to confirm yet.")],
    },
    {
      id: "functional",
      blocks: [openBlock("Break each confirmed feature into screens and behaviors once the client describes them.")],
    },
    {
      id: "constraints",
      blocks: [
        ...byTopic(a.confirmed, "budget").map(statedBlock),
        ...byTopic(a.missing, "budget").map(gapBlock),
        ...byTopic(a.missing, "owner").map(gapBlock),
        ...byTopic(a.missing, "maintenance").map(gapBlock),
      ],
    },
    {
      id: "timeline",
      blocks: [
        ...byTopic(a.confirmed, "timeline").map(statedBlock),
        ...byTopic(a.missing, "deadline").map(gapBlock),
      ],
    },
    {
      id: "pending",
      blocks: pending.length ? pending.map(clarifyBlock) : [openBlock("No vague wording is left to clarify.")],
    },
  ];
}

/* Applies a resolved review item to the document. */
export function applyResolution(sections: DocSection[], f: Finding, answer?: string): DocSection[] {
  return sections.map((s): DocSection => {
    if (f.kind === "unclear") {
      if (s.id === "pending") {
        return { ...s, blocks: s.blocks.filter((b) => b.sourceId !== f.id) };
      }
      if (s.id === "confirmed" && answer) {
        const added: Block = {
          id: nid("b"),
          text: answer,
          tone: "confirmed",
          label: `Clarified “${f.quote}”`,
          sourceId: f.id,
        };
        return { ...s, blocks: [...s.blocks, added] };
      }
      return s;
    }
    // Missing field: fill its gap with the answer, or mark it as decided by the team.
    return {
      ...s,
      blocks: s.blocks.map((b): Block => {
        if (b.sourceId !== f.id) return b;
        return answer
          ? { ...b, text: answer, tone: "confirmed" }
          : { ...b, text: "", tone: "team", prompt: "Marked resolved by the team without a client answer." };
      }),
    };
  });
}

/* Editing a line turns gaps and inferences into team-written text, so they never look confirmed. */
export function setBlockText(b: Block, text: string): Block {
  if (text === b.text) return b;
  const tone: Tone =
    text && (b.tone === "missing" || b.tone === "open" || b.tone === "inferred") ? "team" : b.tone;
  return { ...b, text, tone };
}

export const canDelete = (tone: Tone) =>
  tone === "confirmed" || tone === "inferred" || tone === "team" || tone === "open";

const TAG: Partial<Record<Tone, string>> = {
  inferred: "(inferred, not stated)",
  unclear: "(unclear)",
  missing: "(missing)",
  open: "(to be confirmed)",
  team: "(added by team)",
};

function blockLine(b: Block): string {
  const body = b.text.trim() || (b.prompt ? `To be confirmed. ${b.prompt}` : "To be confirmed");
  const label = b.label ? `${b.label}: ` : "";
  const tag = TAG[b.tone];
  return `- ${label}${body}${tag ? ` ${tag}` : ""}`;
}

export function toMarkdown(
  sections: DocSection[],
  deliverables: Deliverable[],
  questions: Question[],
  summary: { score: number; label: string }
): string {
  const lines: string[] = ["# Project brief", "", `Clarity: ${summary.score}% (${summary.label})`, ""];
  for (const s of sections) {
    lines.push(`## ${SECTION_TITLES[s.id]}`, "");
    lines.push(...s.blocks.map(blockLine), "");
  }
  lines.push("## Deliverables checklist", "");
  lines.push(
    ...(deliverables.length
      ? deliverables.map((d) => `- [${d.done ? "x" : " "}] ${d.text} (${d.tag})`)
      : ["- None"])
  );
  lines.push("", "## Questions for the client", "");
  lines.push(...(questions.length ? questions.map((q, i) => `${i + 1}. ${q.text}`) : ["- None"]));
  return lines.join("\n");
}

export function toEmail(questions: Question[]): string {
  return [
    "Hi,",
    "",
    "Thanks for sending the project request. Before we start, could you help us confirm a few details?",
    "",
    ...questions.map((q, i) => `${i + 1}. ${q.text}`),
    "",
    "Thank you,",
    "[Your name]",
  ].join("\n");
}
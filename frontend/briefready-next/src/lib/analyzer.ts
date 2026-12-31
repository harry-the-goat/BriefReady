// Rule-based analysis engine. Pure functions only: no React, no state.
import type { AnalysisResult } from "./api-types";

export type Status = "idle" | "loading" | "ready";
export type Bucket = "confirmed" | "unclear" | "missing";

export interface Span {
  start: number;
  end: number;
}

export interface Finding {
  id: string;
  kind: Bucket;
  topic: "budget" | "timeline" | "feature" | "vague" | "deadline" | "owner" | "done" | "maintenance";
  title: string;
  detail: string;
  quote?: string; // exact client text
  sourceStatus?: "explicit" | "inferred";
  sourceCategory?: string;
  context?: string; // sentence around an unclear word
  span?: Span; // character offsets in the original text
  question?: string; // suggested clarifying question
  resolved?: boolean;
  answer?: string; // client's answer, if one was recorded
}

export interface Analysis {
  confirmed: Finding[];
  unclear: Finding[];
  missing: Finding[];
}

export interface Deliverable {
  id: string;
  text: string;
  done: boolean;
  tag: "Confirmed" | "Needs decision";
}

export interface Question {
  id: string;
  text: string;
  group: "logistics" | "vague";
  sourceId?: string;
  quote?: string;
}

export const EXAMPLES = [
  {
    label: "Vague Website",
    text: "Build a modern website quickly. It should have a homepage, an about page and a contact form. We need it to look clean and be scalable.",
  },
  {
    label: "E-commerce Redesign",
    text: "Redesign our online shop with Shopify. Add product filters, a wishlist and checkout with UPI. Budget is around 80000 INR. Launch by March 15.",
  },
  {
    label: "Mobile App MVP",
    text: "We need a simple mobile app for booking appointments. Users log in with Google, pick a slot and get a reminder. ASAP, and it should be cheap.",
  },
];

let seq = 0;
export const nid = (prefix: string) => `${prefix}-${++seq}`;

/** Adapt the verified backend contract to the editor's existing view model. */
export function fromBackend(result: AnalysisResult) {
  const topicFor = (category: string): Finding["topic"] => {
    if (category === "budget") return "budget";
    if (category === "timeline") return "timeline";
    return "feature";
  };
  const confirmed: Finding[] = result.requirements.map((item) => {
    const quote = item.evidence.find((e) => e.status !== "unverified") ?? item.evidence[0];
    return {
      id: nid("c"), kind: "confirmed", topic: topicFor(item.category), title: item.title,
      detail: item.description, quote: quote?.quote, sourceStatus: item.status, sourceCategory: item.category,
      span: quote?.start_offset != null && quote.end_offset != null ? { start: quote.start_offset, end: quote.end_offset } : undefined,
    };
  });
  const unclear: Finding[] = result.ambiguities.map((item) => ({
    id: nid("u"), kind: "unclear", topic: "vague", title: item.phrase,
    detail: item.explanation, quote: item.evidence.quote, question: item.suggested_question,
    span: item.evidence.start_offset != null && item.evidence.end_offset != null
      ? { start: item.evidence.start_offset, end: item.evidence.end_offset } : undefined,
  }));
  for (const item of result.contradictions) unclear.push({
    id: nid("u"), kind: "unclear", topic: "vague", title: "Contradiction", detail: item.explanation,
    quote: `${item.evidence_a.quote} / ${item.evidence_b.quote}`,
    question: "Which of these requirements should take priority?",
  });
  const missing: Finding[] = result.missing_information.map((item) => ({
    id: nid("m"), kind: "missing", topic: item.field_name.toLowerCase().includes("budget") ? "budget" : item.field_name.toLowerCase().includes("timeline") || item.field_name.toLowerCase().includes("deadline") ? "deadline" : item.field_name.toLowerCase().includes("accept") || item.field_name.toLowerCase().includes("done") ? "done" : item.field_name.toLowerCase().includes("content") ? "owner" : item.field_name.toLowerCase().includes("maint") || item.field_name.toLowerCase().includes("host") ? "maintenance" : "feature",
    title: item.field_name, detail: item.explanation, question: item.suggested_question,
  }));
  const deliverables: Deliverable[] = result.requirements.map((item) => ({
    id: nid("d"), text: item.title + (item.description ? ` — ${item.description}` : ""), done: false,
    tag: item.status === "explicit" ? "Confirmed" : "Needs decision",
  }));
  const questions: Question[] = result.questions.map((item) => ({
    id: nid("q"), text: item.question_text, group: item.related_finding_type === "ambiguity" ? "vague" : "logistics",
    sourceId: item.related_finding_type === "ambiguity"
      ? unclear.find((finding) => finding.question === item.question_text)?.id
      : item.related_finding_type === "missing_information"
        ? missing.find((finding) => finding.question === item.question_text)?.id
        : undefined,
  }));
  return { analysis: { confirmed, unclear, missing } as Analysis, deliverables, questions };
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (word: string, flags = "i") => new RegExp(`\\b${escapeRegExp(word)}\\b`, flags);

const VAGUE: { word: string; why: string }[] = [
  { word: "modern", why: "“Modern” means different things to different people. Agree on reference sites." },
  { word: "quickly", why: "No deadline is given, so the speed is undefined. Agree on a date." },
  { word: "asap", why: "Urgency without a date. Agree on a deadline." },
  { word: "fast", why: "“Fast” needs a measurable target, such as page load time." },
  { word: "simple", why: "“Simple” has no fixed scope. List the screens or features." },
  { word: "clean", why: "Visual style is subjective. Agree on example designs." },
  { word: "scalable", why: "Undefined. Agree on expected users or traffic." },
  { word: "cheap", why: "No budget is named. Agree on a range." },
  { word: "easy", why: "“Easy” depends on the user. Describe the steps instead." },
  { word: "user-friendly", why: "Undefined. Describe the actions a user should complete." },
];

const FEATURE_RE =
  /\b(page|pages|homepage|about|contact|form|shop|store|cart|checkout|wishlist|filter|filters|login|log in|sign ?up|dashboard|booking|book|notification|reminder|payment|upi|stripe|shopify|wordpress|react|mobile|app|website|search|blog|feature|integrat\w*|google|api)\b/i;
const BUDGET_RE = /(\$|₹|€|£|\bINR\b|\bUSD\b|\bbudget\b|\b\d[\d,]*\s?(k|inr|usd|rupees|dollars)\b)/i;
// "before" and "until" describe order, not dates, so they are not matched.
const DEADLINE_RE =
  /\b(deadline|due|\d+\s?(days?|weeks?|months?)|january|february|march|april|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b/i;
const OWNER_RE =
  /\b(provide|supply|send|own|responsible|we'll|i'll|we will|i will)\b[^.]*\b(content|copy|text|images?|logo|photos?|assets?)\b/i;
const DONE_RE = /\b(acceptance|accepted|approve[ds]?|sign[- ]?off|go live|definition of done|done when|tested)\b/i;
const MAINT_RE = /\b(maintain|maintenance|hosting|host|domain|support|updates?|backups?)\b/i;

function shortTitle(text: string) {
  return text.length > 56 ? text.slice(0, 53).trimEnd() + "…" : text;
}

function splitSentences(text: string) {
  const out: { text: string; start: number; end: number }[] = [];
  for (const m of text.matchAll(/[^.!?\n]+[.!?]?/g)) {
    const raw = m[0];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const start = (m.index ?? 0) + (raw.length - raw.trimStart().length);
    out.push({ text: trimmed, start, end: start + trimmed.length });
  }
  return out;
}

export function analyze(text: string) {
  const sentences = splitSentences(text);
  const sentenceAt = (index: number) => sentences.find((s) => index >= s.start && index < s.end)?.text;

  const confirmed: Finding[] = [];
  const deliverables: Deliverable[] = [];

  for (const s of sentences) {
    const span = { start: s.start, end: s.end };
    if (BUDGET_RE.test(s.text)) {
      confirmed.push({
        id: nid("c"),
        kind: "confirmed",
        topic: "budget",
        title: "Budget",
        detail: "Budget named in the request.",
        quote: s.text,
        span,
      });
    } else if (DEADLINE_RE.test(s.text)) {
      confirmed.push({
        id: nid("c"),
        kind: "confirmed",
        topic: "timeline",
        title: "Timeline",
        detail: "Timeline named in the request.",
        quote: s.text,
        span,
      });
    }
    if (FEATURE_RE.test(s.text)) {
      const hasVague = VAGUE.some((v) => wordRe(v.word).test(s.text));
      confirmed.push({
        id: nid("c"),
        kind: "confirmed",
        topic: "feature",
        title: shortTitle(s.text),
        detail: "",
        quote: s.text,
        span,
      });
      deliverables.push({
        id: nid("d"),
        text: s.text,
        done: false,
        tag: hasVague ? "Needs decision" : "Confirmed",
      });
    }
  }

  const unclear: Finding[] = [];
  for (const v of VAGUE) {
    for (const m of text.matchAll(wordRe(v.word, "gi"))) {
      const start = m.index ?? 0;
      unclear.push({
        id: nid("u"),
        kind: "unclear",
        topic: "vague",
        title: m[0],
        detail: v.why,
        quote: m[0],
        context: sentenceAt(start),
        span: { start, end: start + m[0].length },
        question: `What exactly do you mean by “${m[0]}”?`,
      });
    }
  }
  unclear.sort((a, b) => (a.span?.start ?? 0) - (b.span?.start ?? 0));

  const missing: Finding[] = [];
  const gap = (topic: Finding["topic"], title: string, detail: string, question: string) => {
    missing.push({ id: nid("m"), kind: "missing", topic, title, detail, question });
  };
  if (!BUDGET_RE.test(text))
    gap("budget", "Budget", "No budget or price range is mentioned.", "What budget range do you have in mind?");
  if (!DEADLINE_RE.test(text))
    gap("deadline", "Deadline", "No launch date or timeline is given.", "When does this need to be live?");
  if (!OWNER_RE.test(text))
    gap(
      "owner",
      "Content owner",
      "Nobody is named for copy, images, or logos.",
      "Who will provide the copy, images, and logo, and by when?"
    );
  if (!DONE_RE.test(text))
    gap(
      "done",
      "Definition of done",
      "No acceptance criteria are given.",
      "What must be true for you to accept the project as finished?"
    );
  if (!MAINT_RE.test(text))
    gap(
      "maintenance",
      "Maintenance and hosting",
      "No hosting, domain, or post-launch support is mentioned.",
      "Who will host the site and handle updates after launch?"
    );

  const questions: Question[] = [
    ...missing.map((f): Question => ({
      id: nid("q"),
      text: f.question ?? "",
      group: "logistics",
      sourceId: f.id,
    })),
    ...unclear.map((f): Question => ({
      id: nid("q"),
      text: f.question ?? "",
      group: "vague",
      sourceId: f.id,
      quote: f.quote,
    })),
  ];

  return { analysis: { confirmed, unclear, missing } as Analysis, deliverables, questions };
}

export function riskFor(score: number) {
  if (score >= 75) return { label: "Low risk", text: "text-confirmed", bar: "bg-confirmed" };
  if (score >= 45) return { label: "Medium risk", text: "text-unclear", bar: "bg-unclear" };
  return { label: "High risk", text: "text-risk", bar: "bg-risk" };
}

/*
 * Clarity = (confirmed + resolved) / (confirmed + unclear + missing).
 * Resolved items count as clarified, but they stay separate from stated facts.
 */
export function scoreOf(a: Analysis) {
  const resolvedUnclear = a.unclear.filter((f) => f.resolved).length;
  const resolvedMissing = a.missing.filter((f) => f.resolved).length;
  const resolved = resolvedUnclear + resolvedMissing;
  const total = a.confirmed.length + a.unclear.length + a.missing.length;
  const score = total ? Math.round(((a.confirmed.length + resolved) / total) * 100) : 0;
  return {
    score,
    total,
    confirmed: a.confirmed.length,
    resolved,
    openUnclear: a.unclear.length - resolvedUnclear,
    openMissing: a.missing.length - resolvedMissing,
    risk: riskFor(score),
  };
}

export type Stats = ReturnType<typeof scoreOf>;

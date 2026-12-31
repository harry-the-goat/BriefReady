"use client";

import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import type { Analysis, Finding } from "@/lib/analyzer";
import { SECTION_TITLES, type DocSection, type Tone } from "@/lib/document";

interface Owner {
  id: string;
  kind: "confirmed" | "unclear";
}

interface Segment {
  text: string;
  owner: Owner | null;
}

/* Splits the original text into runs, each painted by one finding's span. */
function buildSegments(text: string, a: Analysis): Segment[] {
  const owners: (Owner | null)[] = Array.from({ length: text.length }, () => null);

  const paint = (list: Finding[], kind: Owner["kind"]) => {
    for (const f of list) {
      if (!f.span) continue;
      for (let i = f.span.start; i < f.span.end && i < owners.length; i++) {
        owners[i] = { id: f.id, kind };
      }
    }
  };
  paint(a.confirmed, "confirmed");
  // Resolved unclear words are not painted, so amber marks only open wording.
  paint(
    a.unclear.filter((f) => !f.resolved),
    "unclear"
  );

  const out: Segment[] = [];
  let i = 0;
  while (i < owners.length) {
    const o = owners[i];
    let j = i + 1;
    while (j < owners.length && owners[j]?.id === o?.id && owners[j]?.kind === o?.kind) j++;
    out.push({ text: text.slice(i, j), owner: o });
    i = j;
  }
  return out;
}

const TONE_DOT: Record<Tone, string> = {
  confirmed: "bg-confirmed",
  unclear: "bg-unclear",
  missing: "bg-risk",
  inferred: "bg-muted",
  open: "bg-subtle",
  team: "bg-accent",
};

interface Props {
  text: string;
  analysis: Analysis;
  sections: DocSection[];
  open: boolean;
  onToggle: () => void;
  activeId: string | null;
  onHover: (id: string | null) => void;
  onPick: (id: string) => void;
}

export default function SourceEvidence({
  text,
  analysis,
  sections,
  open,
  onToggle,
  activeId,
  onHover,
  onPick,
}: Props) {
  const [view, setView] = useState<"original" | "compare">("original");
  const segments = useMemo(() => buildSegments(text, analysis), [text, analysis]);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  const originalBlock = (
    <p className="font-document whitespace-pre-wrap text-[16px] leading-[1.9] text-ink">
      {segments.map((seg, idx) => {
        const owner = seg.owner;
        if (!owner) return <span key={idx}>{seg.text}</span>;
        const active = activeId === owner.id;
        return (
          <mark
            key={idx}
            onMouseEnter={() => onHover(owner.id)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onPick(owner.id)}
            className={`box-decoration-clone cursor-pointer rounded-[4px] px-1 py-px text-ink transition-shadow duration-200 ${
              owner.kind === "confirmed" ? "bg-confirmed/15" : "bg-unclear/20"
            } ${active ? "shadow-[0_0_0_1px_rgba(56,189,248,0.7)]" : ""}`}
          >
            {seg.text}
          </mark>
        );
      })}
    </p>
  );

  return (
    <section id="source-evidence" aria-label="Original request" className="glass scroll-mt-28 overflow-hidden rounded-[14px]">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left"
      >
        <span className="text-sm font-semibold">
          Original request
          <span className="ml-2 font-normal text-subtle">{words} words · evidence</span>
        </span>
        <ChevronDown size={16} className={`text-muted transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="fade-up border-t border-line px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-4 rounded-[3px] bg-confirmed/30" aria-hidden />
                Confirmed phrase
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-4 rounded-[3px] bg-unclear/40" aria-hidden />
                Unclear phrase
              </span>
            </div>

            <div role="tablist" aria-label="View" className="grid grid-cols-2 rounded-[10px] border border-line bg-canvas/60 p-1 text-xs">
              {(["original", "compare"] as const).map((v) => (
                <button
                  key={v}
                  role="tab"
                  aria-selected={view === v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`rounded-[7px] px-3 py-1 capitalize transition-colors duration-200 ${
                    view === v ? "bg-white/[0.08] text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {view === "original" ? (
            <div className="mt-5 max-w-[68ch]">{originalBlock}</div>
          ) : (
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-muted">Original request</p>
                <div className="mt-2">{originalBlock}</div>
              </div>

              <div>
                <p className="text-xs font-medium text-muted">Interpreted brief</p>
                <div className="mt-2 space-y-4">
                  {sections.map((s) => (
                    <div key={s.id}>
                      <p className="text-xs font-semibold text-muted">{SECTION_TITLES[s.id]}</p>
                      <ul className="mt-1.5 space-y-1.5">
                        {s.blocks.length === 0 && <li className="text-sm text-subtle">Nothing here yet.</li>}
                        {s.blocks.map((b) => (
                          <li
                            key={b.id}
                            onMouseEnter={() => b.sourceId && onHover(b.sourceId)}
                            onMouseLeave={() => onHover(null)}
                            className="flex items-start gap-2.5 text-sm"
                          >
                            <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT[b.tone]}`} aria-hidden />
                            {b.text ? (
                              <span className="text-ink">{b.text}</span>
                            ) : (
                              <span className="italic text-subtle">{b.prompt ?? b.label ?? "To be confirmed"}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
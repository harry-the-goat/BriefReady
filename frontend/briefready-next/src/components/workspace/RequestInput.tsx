"use client";

import { ArrowRight, ArrowUpRight, ChevronDown, Loader2 } from "lucide-react";
import type { Status } from "@/lib/analyzer";

interface Example {
  label: string;
  text: string;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  status: Status;
  stale: boolean;
  expanded: boolean;
  onToggle: () => void;
  preview: string;
  wordCount: number;
  vagueCount: number;
  examples: Example[];
  onPickExample: (text: string) => void;
  onLoadNext: () => void;
  onAnalyze: () => void;
}

export default function RequestInput({
  value,
  onChange,
  status,
  stale,
  expanded,
  onToggle,
  preview,
  wordCount,
  vagueCount,
  examples,
  onPickExample,
  onLoadNext,
  onAnalyze,
}: Props) {
  const ready = status === "ready";
  const loading = status === "loading";
  const showBody = !ready || expanded;

  return (
    <section aria-labelledby="request-title" className="glass fade-up rounded-[16px] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="request-title" className="text-sm font-semibold">
          Client request
        </h2>

        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-muted">
            {wordCount} {wordCount === 1 ? "word" : "words"}
          </span>
          <span
            className={`rounded-full border px-2.5 py-1 transition-colors duration-300 ${
              vagueCount > 0
                ? "border-unclear/30 bg-unclear/10 text-unclear"
                : "border-line bg-white/[0.03] text-muted"
            }`}
          >
            {vagueCount} vague {vagueCount === 1 ? "term" : "terms"}
          </span>
          {ready && (
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={expanded}
              className="ml-1 inline-flex items-center gap-1.5 font-medium text-muted transition hover:text-ink"
            >
              {expanded ? "Collapse" : "Edit request"}
              <ChevronDown size={14} className={`transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
      </div>

      {ready && !expanded && (
        <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">{preview}</p>
      )}

      {showBody && (
        <div className="mt-4">
          <div className="rounded-[12px] border border-line bg-canvas/60 p-4 transition-[border-color,box-shadow] duration-300 focus-within:border-accent/60 focus-within:shadow-[0_0_0_4px_rgba(56,189,248,0.12)]">
            <textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              rows={4}
              aria-label="Client request"
              placeholder="Paste the client’s message exactly as they wrote it, including any detail that seems obvious."
              className="field-sizing-content min-h-[140px] w-full resize-y bg-transparent text-[16px] leading-7 text-ink outline-none placeholder:text-subtle"
            />
          </div>

          {stale && (
            <p className="mt-2 text-xs text-unclear">
              The request has changed since the last analysis. Analyze again to update the brief.
            </p>
          )}

          {loading && <div className="shimmer mt-4 h-1 w-full rounded-full" aria-hidden />}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {!value.trim() ? (
                <>
                  <span className="text-xs text-subtle">Try an example</span>
                  {examples.map((ex) => (
                    <button
                      key={ex.label}
                      type="button"
                      onClick={() => onPickExample(ex.text)}
                      className="group inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition duration-200 hover:-translate-y-px hover:border-accent/50 hover:text-accent"
                    >
                      {ex.label}
                      <ArrowUpRight size={12} className="opacity-50 transition group-hover:opacity-100" />
                    </button>
                  ))}
                </>
              ) : (
                ready && (
                  <button
                    type="button"
                    onClick={onLoadNext}
                    className="text-xs text-subtle transition hover:text-muted"
                  >
                    Load another example
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={onAnalyze}
              disabled={loading}
              aria-busy={loading}
              className="group inline-flex h-11 items-center gap-2 rounded-[12px] bg-accent px-5 text-sm font-semibold text-accent-ink transition duration-200 hover:-translate-y-px hover:brightness-110 active:translate-y-0 disabled:cursor-wait disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Analyzing
                </>
              ) : (
                <>
                  Analyze request
                  <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
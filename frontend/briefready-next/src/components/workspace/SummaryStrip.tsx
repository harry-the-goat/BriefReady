"use client";

import type { Stats } from "@/lib/analyzer";

interface Props {
  stats: Stats | null;
  onSelect: (id: string) => void;
}

export default function SummaryStrip({ stats, onSelect }: Props) {
  if (!stats) {
    return (
      <section
        aria-label="Analysis summary"
        className="rounded-[14px] border border-dashed border-line px-5 py-4 text-sm text-subtle"
      >
        Clarity, confirmed requirements and open items appear here after analysis.
      </section>
    );
  }

  const total = stats.total || 1;
  const segments = [
    { key: "confirmed", count: stats.confirmed, cls: "bg-confirmed" },
    { key: "resolved", count: stats.resolved, cls: "bg-confirmed/40" },
    { key: "unclear", count: stats.openUnclear, cls: "bg-unclear" },
    { key: "missing", count: stats.openMissing, cls: "bg-risk" },
  ];

  const cells = [
    { label: "Clarity", value: `${stats.score}%`, note: stats.risk.label, dot: stats.risk.bar, valueCls: stats.risk.text, target: "sec-overview" },
    { label: "Confirmed", value: String(stats.confirmed), note: "Stated in the request", dot: "bg-confirmed", valueCls: "text-ink", target: "sec-confirmed" },
    { label: "Unclear wording", value: String(stats.openUnclear), note: "Open", dot: "bg-unclear", valueCls: "text-ink", target: "review-panel" },
    { label: "Missing information", value: String(stats.openMissing), note: "Open", dot: "bg-risk", valueCls: "text-ink", target: "review-panel" },
  ];

  return (
    <section aria-label="Analysis summary" className="overflow-hidden rounded-[14px] border border-line bg-panel">
      <div className="grid grid-cols-2 md:grid-cols-4">
        {cells.map((c, i) => (
          <button
            type="button"
            key={c.label}
            onClick={() => onSelect(c.target)}
            className={[
              "px-5 py-4",
              "w-full text-left transition-colors hover:bg-accent/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
              i % 2 === 1 ? "border-l border-line" : "",
              i >= 2 ? "border-t border-line" : "",
              "md:border-t-0",
              i > 0 ? "md:border-l md:border-line" : "",
            ].join(" ")}
          >
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} aria-hidden />
              {c.label}
            </div>
            <p className={`mt-1.5 text-2xl font-semibold tabular-nums ${c.valueCls}`}>{c.value}</p>
            <p className="mt-0.5 text-xs text-subtle">{c.note}</p>
          </button>
        ))}
      </div>

      <div className="border-t border-line px-5 py-3">
        <div
          role="img"
          aria-label={`Clarity ${stats.score}%: ${stats.confirmed} confirmed, ${stats.resolved} resolved, ${stats.openUnclear} unclear, ${stats.openMissing} missing`}
          className="flex h-1.5 overflow-hidden rounded-full bg-line"
        >
          {segments.map((s) =>
            s.count > 0 ? (
              <div
                key={s.key}
                className={`${s.cls} transition-[width] duration-500 ease-out`}
                style={{ width: `${(s.count / total) * 100}%` }}
              />
            ) : null
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-3 rounded-full bg-confirmed" aria-hidden />
            Confirmed
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-3 rounded-full bg-confirmed/40" aria-hidden />
            Resolved
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-3 rounded-full bg-unclear" aria-hidden />
            Open wording
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-3 rounded-full bg-risk" aria-hidden />
            Open fields
          </span>
        </div>
      </div>
    </section>
  );
}
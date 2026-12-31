import type { Analysis, Deliverable, Finding, Question, Stats } from "@/lib/analyzer";
import { SECTION_TITLES, type DocSection, type SectionId } from "@/lib/document";

interface Props {
  title: string;
  stats: Stats;
  analysis: Analysis;
  sections: DocSection[];
  deliverables: Deliverable[];
  questions: Question[];
}

const STATUS_COLORS = {
  explicit: "#3478D4",
  inferred: "#8B6CCB",
  missing: "#E5A23B",
  pending: "#D65B5B",
};

const sectionNumber = (id: SectionId) => String(Object.keys(SECTION_TITLES).indexOf(id) + 1).padStart(2, "0");

function ChartRing({ value }: { value: number }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg className="print-ring" viewBox="0 0 100 100" role="img" aria-label={`Clarity score ${value} percent`}>
      <circle cx="50" cy="50" r={radius} fill="none" stroke="#E4EAF2" strokeWidth="8" />
      <circle
        cx="50" cy="50" r={radius} fill="none" stroke="#3478D4" strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${(circumference * value) / 100} ${circumference}`}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="48" textAnchor="middle" className="print-ring-value">{value}%</text>
      <text x="50" y="62" textAnchor="middle" className="print-ring-caption">CLARITY</text>
    </svg>
  );
}

function RiskGauge({ clarity, label }: { clarity: number; label: string }) {
  const openness = 100 - clarity;
  const radius = 37;
  const circumference = Math.PI * radius;
  const color = label === "High risk" ? "#D65B5B" : label === "Medium risk" ? "#E5A23B" : "#3478D4";
  return (
    <svg className="print-risk-gauge" viewBox="0 0 100 63" role="img" aria-label={`${label}; open information index ${openness} percent`}>
      <path d="M 13 51 A 37 37 0 0 1 87 51" fill="none" stroke="#E5EAF1" strokeWidth="9" strokeLinecap="round" />
      <path
        d="M 13 51 A 37 37 0 0 1 87 51" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
        strokeDasharray={`${(circumference * openness) / 100} ${circumference}`}
      />
      <text x="50" y="42" textAnchor="middle" className="print-gauge-value">{openness}%</text>
      <text x="50" y="58" textAnchor="middle" className="print-gauge-label">OPEN INFORMATION</text>
    </svg>
  );
}

function findingStatus(finding: Finding) {
  return finding.sourceStatus === "inferred" ? "inferred" : "explicit";
}

function RequirementRow({ finding }: { finding: Finding }) {
  const status = findingStatus(finding);
  return (
    <li className={`print-req-row print-req-${status}`}>
      <span className="print-req-dot" aria-hidden="true" />
      <div className="print-req-copy">
        <div className="print-req-heading"><strong>{finding.title}</strong><span>{status === "inferred" ? "Inferred" : "Confirmed"}</span></div>
        <p>{finding.detail || finding.quote || finding.title}</p>
      </div>
    </li>
  );
}

function ReportSection({ id, sections, highlights = false }: { id: SectionId; sections: DocSection[]; highlights?: boolean }) {
  const section = sections.find((item) => item.id === id);
  if (!section) return null;
  const blocks = highlights ? section.blocks.slice(0, 3) : section.blocks;
  const tones = { confirmed: "Confirmed", unclear: "Needs decision", missing: "Missing", inferred: "Inferred", open: "To define", team: "Team note" };
  return (
    <section className="print-report-section">
      <h3><span className="print-section-index">{sectionNumber(id)}</span>{SECTION_TITLES[id]}</h3>
      {blocks.length ? blocks.map((block) => (
        <div className={`print-report-block print-tone-${block.tone}`} key={block.id}>
          <span className="print-status-label">{tones[block.tone]}</span>
          {block.label && <span className="print-block-label">{block.label}</span>}
          <p>{block.text || block.prompt || "To be confirmed"}</p>
        </div>
      )) : <p className="print-empty">No details provided.</p>}
      {highlights && section.blocks.length > blocks.length && <p className="print-more-note">+ {section.blocks.length - blocks.length} more listed in requirements</p>}
    </section>
  );
}

export default function PrintReport({ title, stats, analysis, sections, deliverables, questions }: Props) {
  const explicit = analysis.confirmed.filter((item) => item.sourceStatus !== "inferred");
  const inferred = analysis.confirmed.filter((item) => item.sourceStatus === "inferred");
  const missing = analysis.missing;
  const pending = analysis.unclear;
  const total = explicit.length + inferred.length + missing.length + pending.length;
  const counts = [
    { key: "explicit", label: "Confirmed", count: explicit.length },
    { key: "inferred", label: "Inferred", count: inferred.length },
    { key: "missing", label: "Missing info", count: missing.length },
    { key: "pending", label: "Pending decisions", count: pending.length },
  ] as const;
  const byArea = new Map<string, { explicit: number; inferred: number }>();
  for (const item of analysis.confirmed) {
    const category = item.sourceCategory?.replaceAll("_", " ") ?? "Other";
    const area = category.charAt(0).toUpperCase() + category.slice(1);
    const current = byArea.get(area) ?? { explicit: 0, inferred: 0 };
    current[item.sourceStatus === "inferred" ? "inferred" : "explicit"] += 1;
    byArea.set(area, current);
  }
  const areaRows = [...byArea.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const unresolved = missing.length + pending.length;
  const objectives = sections.find((item) => item.id === "objectives")?.blocks.filter((item) => item.text.trim()).length ?? 0;
  const questionGroups = [
    { id: "vague", label: "Clarifications", items: questions.filter((item) => item.group === "vague") },
    { id: "logistics", label: "Project details", items: questions.filter((item) => item.group === "logistics") },
  ].filter((group) => group.items.length > 0);

  function renderRisks() {
    return (
      <div className="print-risk-factors">
        <div>
          <h4>Information to confirm <span>{missing.length}</span></h4>
          {missing.length ? <ul>{missing.map((item, index) => <li key={`${item.title}-${index}`}><i className="print-risk-icon print-icon-amber" />{item.title}</li>)}</ul> : <p>No required information is marked missing.</p>}
        </div>
        <div>
          <h4>Open decisions <span>{pending.length}</span></h4>
          {pending.length ? <ul>{pending.map((item, index) => <li key={`${item.title}-${index}`}><i className="print-risk-icon print-icon-red" />{item.title}</li>)}</ul> : <p>No unclear decisions are currently open.</p>}
        </div>
      </div>
    );
  }

  return (
    <article className="print-report" aria-hidden="true">
      <section className="print-page print-page-overview">
        <header className="print-masthead">
          <div className="print-brand"><span className="print-brand-mark">B</span><span>BriefReady</span></div>
          <span className="print-doc-label">PROJECT INTELLIGENCE BRIEF</span>
        </header>
        <div className="print-health-hero">
          <div className="print-overview-copy">
            <p className="print-eyebrow">PROJECT OVERVIEW</p>
            <h1>{title || "Project brief"}</h1>
            <p className="print-summary">A project snapshot based on the available request, with confirmed scope and unresolved information kept distinct.</p>
            <div className={`print-risk-pill print-risk-${stats.risk.label.toLowerCase().split(" ")[0]}`}><span />{stats.risk.label}<small>Overall assessment</small></div>
          </div>
          <div className="print-ring-wrap"><ChartRing value={stats.score} /><p>Project clarity</p></div>
        </div>
        <section className="print-dashboard-panel">
          <div className="print-panel-heading"><div><p className="print-eyebrow">REQUIREMENT STATUS</p><h2>What is known so far</h2></div><span>{total} tracked items</span></div>
          <div className="print-stacked-bar" role="img" aria-label={counts.map((item) => `${item.count} ${item.label}`).join(", ")}>
            {total > 0 && counts.filter((item) => item.count > 0).map((item) => <span key={item.key} style={{ width: `${(item.count / total) * 100}%`, backgroundColor: STATUS_COLORS[item.key] }} />)}
          </div>
          <div className="print-bar-legend">{counts.map((item) => <span key={item.key}><i style={{ backgroundColor: STATUS_COLORS[item.key] }} />{item.label}<b>{item.count}</b></span>)}</div>
        </section>
        <div className="print-stat-grid">
          {counts.map((item) => <div className={`print-stat-card print-stat-${item.key}`} key={item.key}><span className="print-stat-number">{item.count}</span><span className="print-stat-label">{item.label}</span></div>)}
        </div>
        <div className="print-overview-columns">
          <ReportSection id="overview" sections={sections} />
          <ReportSection id="objectives" sections={sections} />
        </div>
        <ReportSection id="confirmed" sections={sections} highlights />
      </section>

      <section className="print-page print-page-requirements">
        <header className="print-page-heading"><p className="print-eyebrow">SCOPE & DELIVERY</p><h2>Requirements intelligence</h2><p>Requirement status and area coverage are calculated from items present in this analysis.</p></header>
        <div className="print-scope-flow" aria-label="Scope relationship">
          <div><span>01</span><strong>Objectives</strong><small>{objectives} stated or defined</small></div><b aria-hidden="true">&rarr;</b>
          <div><span>02</span><strong>Requirements</strong><small>{analysis.confirmed.length} analyzed</small></div><b aria-hidden="true">&rarr;</b>
          <div><span>03</span><strong>Deliverables</strong><small>{deliverables.length} listed</small></div>
        </div>
        <div className="print-requirements-layout">
          <div className="print-requirement-list">
            <section className="print-dashboard-panel">
              <div className="print-panel-heading"><div><p className="print-eyebrow">DEFINED SCOPE</p><h2>Confirmed requirements</h2></div><span>{explicit.length}</span></div>
              {explicit.length ? <ul>{explicit.map((item) => <RequirementRow key={item.id} finding={item} />)}</ul> : <p className="print-empty">No explicit requirements were identified.</p>}
            </section>
            {inferred.length > 0 && <section className="print-dashboard-panel print-inferred-panel"><div className="print-panel-heading"><div><p className="print-eyebrow">AI SIGNAL</p><h2>Inferred requirements</h2></div><span>{inferred.length}</span></div><ul>{inferred.map((item) => <RequirementRow key={item.id} finding={item} />)}</ul></section>}
            {missing.length > 0 && <section className="print-dashboard-panel print-missing-panel"><div className="print-panel-heading"><div><p className="print-eyebrow">UNDEFINED SCOPE</p><h2>Information gaps</h2></div><span>{missing.length}</span></div><ul>{missing.map((item, index) => <li className="print-gap-row" key={`${item.title}-${index}`}><span className="print-gap-mark">?</span><div><strong>{item.title}</strong><p>{item.detail}</p></div></li>)}</ul></section>}
          </div>
          <aside className="print-insight-rail">
            <section className="print-dashboard-panel"><div className="print-panel-heading"><div><p className="print-eyebrow">AREA COVERAGE</p><h2>Explicit share</h2></div></div><p className="print-chart-note">Share of analyzed requirements that are explicitly stated.</p>
              {areaRows.length ? <div className="print-area-bars">{areaRows.map(([area, areaCount]) => { const areaTotal = areaCount.explicit + areaCount.inferred; const percent = Math.round((areaCount.explicit / areaTotal) * 100); return <div className="print-area-row" key={area}><div><span>{area}</span><b>{percent}%</b></div><div className="print-area-track"><i style={{ width: `${percent}%` }} /></div><small>{areaCount.explicit} explicit / {areaTotal} total</small></div>; })}</div> : <p className="print-empty">No categorized requirements are available for comparison.</p>}
            </section>
            <section className="print-dashboard-panel print-risk-panel"><div className="print-panel-heading"><div><p className="print-eyebrow">PROJECT RISK</p><h2>Open information</h2></div><span className={`print-risk-text print-risk-${stats.risk.label.toLowerCase().split(" ")[0]}`}>{stats.risk.label}</span></div><RiskGauge clarity={stats.score} label={stats.risk.label} /><p className="print-chart-note">Index is 100 minus the current clarity score; it reflects unresolved information, not delivery probability.</p>{renderRisks()}</section>
          </aside>
        </div>
      </section>

      <section className="print-page print-page-decisions">
        <header className="print-page-heading"><p className="print-eyebrow">REVIEW & ALIGNMENT</p><h2>Decisions & deliverables</h2><p>Resolve open items and confirm the delivery checklist before work begins.</p></header>
        <div className="print-decision-layout">
          <div className="print-decision-column">
            <section className="print-dashboard-panel"><div className="print-panel-heading"><div><p className="print-eyebrow">CLIENT INPUT</p><h2>Pending decisions</h2></div><span>{pending.length}</span></div>
              {pending.length ? <ol className="print-decision-list">{pending.map((item, index) => <li key={item.id}><span className="print-decision-number">{String(index + 1).padStart(2, "0")}</span><div><strong>{item.title}</strong><p>{item.question || item.detail}</p>{item.quote && <small>Source quote: {item.quote}</small>}</div></li>)}</ol> : <p className="print-empty">No pending decisions from unclear wording.</p>}
            </section>
            {missing.length > 0 && <section className="print-dashboard-panel print-missing-panel"><div className="print-panel-heading"><div><p className="print-eyebrow">MISSING INFORMATION</p><h2>Details to confirm</h2></div><span>{missing.length}</span></div><ul className="print-compact-gaps">{missing.map((item, index) => <li key={`${item.title}-${index}`}><b>{item.title}</b><span>{item.question}</span></li>)}</ul></section>}
          </div>
          <div className="print-delivery-column">
            <section className="print-dashboard-panel"><div className="print-panel-heading"><div><p className="print-eyebrow">SCOPE CHECKLIST</p><h2>Deliverables</h2></div><span>{deliverables.filter((item) => item.done).length}/{deliverables.length}</span></div>
              {deliverables.length ? (
                <ul className="print-deliverable-list">
                  {deliverables.map((item) => (
                    <li key={item.id}>
                      <span className={`print-checkbox${item.done ? " is-done" : ""}`} />
                      <div><strong>{item.text}</strong><small className={item.tag === "Confirmed" ? "print-tag-confirmed" : "print-tag-open"}>{item.tag}</small></div>
                    </li>
                  ))}
                </ul>
              ) : <p className="print-empty">No deliverables listed in the current brief.</p>}
            </section>
            <section className="print-dashboard-panel"><div className="print-panel-heading"><div><p className="print-eyebrow">CLIENT ALIGNMENT</p><h2>Questions</h2></div><span>{questions.length}</span></div>
              {questionGroups.length ? questionGroups.map((group) => <div className="print-question-group" key={group.id}><h4>{group.label}</h4><ol>{group.items.map((item) => <li key={item.id}>{item.text}</li>)}</ol></div>) : <p className="print-empty">No open client questions.</p>}
            </section>
          </div>
        </div>
        <section className="print-readiness-panel"><div><p className="print-eyebrow">PROJECT READINESS</p><h2>{unresolved === 0 ? "Ready for final review" : "Ready for client alignment"}</h2><p>{explicit.length} confirmed requirement{explicit.length === 1 ? "" : "s"}  |  {missing.length} information gap{missing.length === 1 ? "" : "s"}  |  {pending.length} pending decision{pending.length === 1 ? "" : "s"}</p></div><span className="print-readiness-score">{stats.score}%<small>clarity</small></span></section>
        <div className="print-workflow" aria-label="Project brief workflow"><span className="is-complete">Client request</span><b>&rarr;</b><span className={explicit.length ? "is-complete" : ""}>Requirements</span><b>&rarr;</b><span className={unresolved ? "is-current" : "is-complete"}>Client clarification</span><b>&rarr;</b><span>Finalized brief</span></div>
      </section>
    </article>
  );
}


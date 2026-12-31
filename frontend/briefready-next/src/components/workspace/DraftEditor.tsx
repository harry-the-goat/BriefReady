"use client";

import { useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  FileText,
  HelpCircle,
  Layers,
  ListChecks,
  Plus,
  Target,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { EditableBlock, EditableLine } from "./Editable";
import type { Deliverable, Finding } from "@/lib/analyzer";
import {
  DELIVERABLE_IDEAS,
  SECTION_TITLES,
  TONE_LABEL,
  canDelete,
  type Block,
  type DocSection,
  type SectionId,
  type Tone,
} from "@/lib/document";

export const SECTION_ICON: Record<SectionId, LucideIcon> = {
  overview: FileText,
  objectives: Target,
  confirmed: CheckCircle2,
  functional: Layers,
  constraints: Wallet,
  timeline: CalendarDays,
  pending: HelpCircle,
};

const DOT: Record<Tone, string> = {
  confirmed: "bg-confirmed",
  unclear: "bg-unclear",
  missing: "bg-risk",
  inferred: "bg-transparent ring-1 ring-muted",
  open: "bg-transparent ring-1 ring-subtle",
  team: "bg-accent",
};

const LEGEND: Tone[] = ["confirmed", "unclear", "missing", "inferred", "open", "team"];

function evidenceChip(f: Finding | undefined): { text: string; className: string } | null {
  if (!f) return null;
  if (f.resolved) {
    return f.answer
      ? { text: "Client answer", className: "text-confirmed" }
      : { text: "Resolved by team", className: "text-muted" };
  }
  if (f.kind === "missing") return { text: "Not in request", className: "text-risk" };
  if (f.kind === "unclear") return { text: "Unclear wording", className: "text-unclear" };
  return { text: "From request", className: "text-confirmed" };
}

interface Health {
  label: string;
  text: string;
  dot: string;
}

/* Summarizes a section from its lines. Only client-stated lines count as confirmed. */
function healthOf(section: DocSection): Health {
  const blocks = section.blocks;
  if (blocks.length === 0) return { label: "Empty", text: "text-subtle", dot: "bg-subtle" };
  if (section.id === "pending" && blocks.every((b) => b.tone === "open")) {
    return { label: "Nothing pending", text: "text-muted", dot: "bg-muted" };
  }
  const confirmed = blocks.filter((b) => b.tone === "confirmed").length;
  const open = blocks.length - confirmed;
  if (open === 0) return { label: "Confirmed", text: "text-confirmed", dot: "bg-confirmed" };
  if (confirmed === 0) return { label: "Needs input", text: "text-risk", dot: "bg-risk" };
  return { label: "Partly confirmed", text: "text-unclear", dot: "bg-unclear" };
}

function BlockRow({
  block,
  finding,
  active,
  onHover,
  onEvidence,
  onEdit,
  onDelete,
}: {
  block: Block;
  finding: Finding | undefined;
  active: boolean;
  onHover: (id: string | null) => void;
  onEvidence: (id: string) => void;
  onEdit: (text: string) => void;
  onDelete: () => void;
}) {
  const chip = evidenceChip(finding);
  const sourceId = block.sourceId;

  return (
    <div
      onMouseEnter={() => sourceId && onHover(sourceId)}
      onMouseLeave={() => onHover(null)}
      className={`group -mx-2 flex items-start gap-3 rounded-[10px] px-2 py-2 transition-colors duration-200 ${
        active ? "bg-accent/[0.08]" : "hover:bg-white/[0.02]"
      }`}
    >
      <span
        title={TONE_LABEL[block.tone]}
        className={`mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full ${DOT[block.tone]}`}
      />
      <div className="min-w-0 flex-1">
        {block.label && <p className="text-xs text-subtle">{block.label}</p>}
        <EditableBlock
          key={block.text}
          value={block.text}
          placeholder={block.prompt ?? "Write a line."}
          onCommit={onEdit}
          className={`font-document text-[16px] leading-7 ${
            block.tone === "inferred" ? "italic text-muted" : "text-ink"
          }`}
        />
        {chip && sourceId && (
          <button
            type="button"
            onClick={() => onEvidence(sourceId)}
            className={`mt-0.5 text-xs font-medium underline-offset-4 transition hover:underline ${chip.className}`}
          >
            {chip.text}
          </button>
        )}
      </div>
      {canDelete(block.tone) && (
        <button
          type="button"
          onClick={onDelete}
          aria-label="Delete line"
          className="shrink-0 rounded-md p-0.5 text-subtle opacity-0 transition hover:text-risk focus-visible:opacity-100 group-hover:opacity-100"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}

interface Props {
  sections: DocSection[];
  deliverables: Deliverable[];
  findings: Record<string, Finding>;
  activeId: string | null;
  onHover: (id: string | null) => void;
  onEvidence: (id: string) => void;
  onEditBlock: (section: SectionId, block: string, text: string) => void;
  onDeleteBlock: (section: SectionId, block: string) => void;
  onAddBlock: (section: SectionId) => void;
  onToggleDeliverable: (id: string) => void;
  onEditDeliverable: (id: string, text: string) => void;
  onRemoveDeliverable: (id: string) => void;
  onAddDeliverable: (text?: string) => void;
}

export default function DraftEditor({
  sections,
  deliverables,
  findings,
  activeId,
  onHover,
  onEvidence,
  onEditBlock,
  onDeleteBlock,
  onAddBlock,
  onToggleDeliverable,
  onEditDeliverable,
  onRemoveDeliverable,
  onAddDeliverable,
}: Props) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const toggle = (id: string) => setClosed((c) => ({ ...c, [id]: !c[id] }));

  const done = deliverables.filter((d) => d.done).length;
  const progress = deliverables.length ? Math.round((done / deliverables.length) * 100) : 0;
  const ideas = DELIVERABLE_IDEAS.filter((s) => !deliverables.some((d) => d.text === s));

  return (
    <article aria-label="Draft brief" className="space-y-4">
      <header className="glass flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-6 py-4">
        <div>
          <h2 className="text-sm font-semibold">Draft brief</h2>
          <p className="text-xs text-subtle">Every line is editable. Evidence links point to the original request.</p>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {LEGEND.map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${DOT[t]}`} aria-hidden />
              {TONE_LABEL[t]}
            </li>
          ))}
        </ul>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        {sections.map((section) => {
          const Icon = SECTION_ICON[section.id];
          const open = !closed[section.id];
          const health = healthOf(section);

          return (
            <section
              key={section.id}
              id={`sec-${section.id}`}
              aria-labelledby={`title-${section.id}`}
              className="glass fade-up scroll-mt-28 rounded-[14px] p-5"
            >
              <h3 id={`title-${section.id}`} className="text-[15px] font-semibold">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`body-${section.id}`}
                  onClick={() => toggle(section.id)}
                  className="group flex w-full items-center gap-3 text-left"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-accent/10 text-accent transition-colors group-hover:bg-accent/20">
                    <Icon size={17} />
                  </span>
                  <span className="min-w-0 flex-1 transition-colors group-hover:text-accent">
                    {SECTION_TITLES[section.id]}
                  </span>
                  <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${health.text}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${health.dot}`} aria-hidden />
                    {health.label}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`shrink-0 text-subtle transition-transform duration-300 ${open ? "rotate-180" : ""}`}
                  />
                </button>
              </h3>

              <div
                id={`body-${section.id}`}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                  open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className={`min-h-0 overflow-hidden ${open ? "" : "invisible"}`}>
                  <div className="mt-3 border-t border-line pt-2">
                    {section.blocks.map((block) => (
                      <BlockRow
                        key={block.id}
                        block={block}
                        finding={block.sourceId ? findings[block.sourceId] : undefined}
                        active={block.sourceId !== undefined && activeId === block.sourceId}
                        onHover={onHover}
                        onEvidence={onEvidence}
                        onEdit={(text) => onEditBlock(section.id, block.id, text)}
                        onDelete={() => onDeleteBlock(section.id, block.id)}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => onAddBlock(section.id)}
                      className="mt-1 inline-flex items-center gap-1 text-xs text-subtle transition hover:text-accent"
                    >
                      <Plus size={13} /> Add line
                    </button>
                  </div>
                </div>
              </div>
            </section>
          );
        })}

        <section
          id="sec-deliverables"
          aria-labelledby="title-deliverables"
          className="glass fade-up scroll-mt-28 rounded-[14px] p-5 md:col-span-2"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-accent/10 text-accent">
              <ListChecks size={17} />
            </span>
            <h3 id="title-deliverables" className="flex-1 text-[15px] font-semibold">
              Deliverables checklist
            </h3>
            <span className="text-xs tabular-nums text-muted">
              {done} of {deliverables.length} complete
            </span>
          </div>

          <div className="mt-3 h-1 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          {deliverables.length === 0 ? (
            <p className="mt-4 text-sm text-subtle">No deliverables yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {deliverables.map((d) => (
                <li key={d.id} className="group flex items-start gap-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={d.done}
                    onChange={() => onToggleDeliverable(d.id)}
                    aria-label={`Mark complete: ${d.text}`}
                    className="mt-1.5 h-4 w-4 accent-accent"
                  />
                  <div className="min-w-0 flex-1">
                    <EditableLine
                      value={d.text}
                      onSave={(t) => onEditDeliverable(d.id, t)}
                      className={`font-document text-[16px] ${d.done ? "text-subtle line-through" : "text-ink"}`}
                    />
                    <p className={`mt-0.5 text-xs ${d.tag === "Confirmed" ? "text-confirmed" : "text-unclear"}`}>
                      {d.tag}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveDeliverable(d.id)}
                    aria-label="Remove deliverable"
                    className="mt-1 shrink-0 rounded-md p-0.5 text-subtle opacity-0 transition hover:text-risk focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <X size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onAddDeliverable()}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent transition hover:text-accent/80"
            >
              <Plus size={16} /> Add item
            </button>
            {ideas.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onAddDeliverable(s)}
                className="rounded-full border border-line px-3 py-1 text-xs text-muted transition duration-200 hover:-translate-y-px hover:border-accent/50 hover:text-accent"
              >
                + {s}
              </button>
            ))}
          </div>
        </section>
      </div>
    </article>
  );
}
"use client";

import { ChevronDown, Copy, Plus, X } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { EditableLine } from "./Editable";
import type { Analysis, Finding, Question } from "@/lib/analyzer";
import { QUESTION_IDEAS } from "@/lib/document";

interface Props {
  analysis: Analysis;
  questions: Question[];
  activeId: string | null;
  onHover: (id: string | null) => void;
  onResolve: (id: string, answer?: string) => void;
  onEditQuestion: (id: string, text: string) => void;
  onRemoveQuestion: (id: string) => void;
  onAddQuestion: (text?: string) => void;
  onCopyEmail: () => void;
  onCopyQuestions: () => void;
}

export default function ReviewSidebar({
  analysis,
  questions,
  activeId,
  onHover,
  onResolve,
  onEditQuestion,
  onRemoveQuestion,
  onAddQuestion,
  onCopyEmail,
  onCopyQuestions,
}: Props) {
  const openUnclear = analysis.unclear.filter((f) => !f.resolved);
  const openMissing = analysis.missing.filter((f) => !f.resolved);
  const resolved = [...analysis.unclear, ...analysis.missing].filter((f) => f.resolved);
  const ideas = QUESTION_IDEAS.filter((s) => !questions.some((q) => q.text === s));

  return (
    <aside
      id="review-panel"
      aria-label="Review"
      className="glass flex flex-col overflow-hidden rounded-[14px] lg:h-full"
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5">
        <div>
          <h2 className="text-sm font-semibold">Review</h2>
          <p className="text-xs tabular-nums text-subtle">
            {openUnclear.length + openMissing.length} open · {resolved.length} resolved
          </p>
        </div>
        <button
          type="button"
          onClick={onCopyEmail}
          disabled={questions.length === 0}
          className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-line px-2.5 text-xs font-medium text-muted transition hover:border-accent/40 hover:text-ink disabled:opacity-40"
        >
          <Copy size={13} /> Copy email
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2">
        <Group title="Unclear wording" count={openUnclear.length} defaultOpen>
          {openUnclear.length === 0 ? (
            <Empty text="No vague wording left." />
          ) : (
            openUnclear.map((f) => (
              <ReviewItem
                key={f.id}
                finding={f}
                active={activeId === f.id}
                onHover={onHover}
                onResolve={onResolve}
              />
            ))
          )}
        </Group>

        <Group title="Missing information" count={openMissing.length} defaultOpen>
          {openMissing.length === 0 ? (
            <Empty text="Nothing essential is missing." />
          ) : (
            openMissing.map((f) => (
              <ReviewItem
                key={f.id}
                finding={f}
                active={activeId === f.id}
                onHover={onHover}
                onResolve={onResolve}
              />
            ))
          )}
        </Group>

        <Group title="Questions for the client" count={questions.length} defaultOpen>
          {questions.length === 0 && <Empty text="No questions yet." />}
          {questions.map((q) => (
            <QuestionRow
              key={q.id}
              question={q}
              active={q.sourceId !== undefined && activeId === q.sourceId}
              onHover={onHover}
              onEdit={(text) => onEditQuestion(q.id, text)}
              onRemove={() => onRemoveQuestion(q.id)}
            />
          ))}
          <div className="px-2.5 pb-1 pt-2">
            <button
              type="button"
              onClick={onCopyQuestions}
              disabled={questions.length === 0}
              className="ml-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-ink disabled:opacity-40"
            >
              <Copy size={13} /> Copy list
            </button>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ideas.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onAddQuestion(s)}
                  className="rounded-full border border-line px-2.5 py-0.5 text-[11px] text-muted transition hover:border-accent/50 hover:text-accent"
                >
                  + {s}
                </button>
              ))}
            </div>
          </div>
        </Group>

        <Group title="Resolved" count={resolved.length}>
          {resolved.length === 0 && <Empty text="Nothing resolved yet." />}
          {resolved.map((f) => (
            <ResolvedRow key={f.id} finding={f} />
          ))}
        </Group>
      </div>
    </aside>
  );
}

function Group({
  title,
  count,
  defaultOpen = false,
  children,
}: {
  title: string;
  count: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="mb-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 text-left text-sm font-medium text-ink transition hover:bg-white/[0.03]"
      >
        <span className="flex items-center gap-2">
          <ChevronDown size={14} className={`text-subtle transition-transform ${open ? "" : "-rotate-90"}`} />
          {title}
        </span>
        <span className="text-xs tabular-nums text-subtle">{count}</span>
      </button>
      {open && <div className="mb-2 space-y-0.5">{children}</div>}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="px-2.5 py-2 text-sm text-subtle">{text}</p>;
}

function ReviewItem({
  finding,
  active,
  onHover,
  onResolve,
}: {
  finding: Finding;
  active: boolean;
  onHover: (id: string | null) => void;
  onResolve: (id: string, answer?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [answer, setAnswer] = useState("");
  const unclear = finding.kind === "unclear";
  const heading = unclear ? `“${finding.quote}”` : finding.title;

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = answer.trim();
    if (value) onResolve(finding.id, value);
  }

  return (
    <div
      onMouseEnter={() => onHover(finding.id)}
      onMouseLeave={() => onHover(null)}
      className={`rounded-[10px] transition-colors ${active ? "bg-white/[0.04]" : ""}`}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-start gap-2.5 px-2.5 py-2 text-left"
      >
        <span
          className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${unclear ? "bg-unclear" : "bg-risk"}`}
          aria-hidden
        />
        <span className="min-w-0 flex-1 text-sm text-ink">{heading}</span>
        <ChevronDown
          size={14}
          className={`mt-0.5 shrink-0 text-subtle transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="space-y-3 pb-3 pl-7 pr-2.5">
          <p className="text-[13px] leading-5 text-muted">{finding.detail}</p>

          {finding.question && (
            <div>
              <p className="text-xs text-subtle">Ask the client</p>
              <p className="mt-0.5 text-sm text-ink">{finding.question}</p>
            </div>
          )}

          {answering ? (
            <form onSubmit={submit} className="flex items-center gap-2">
              <input
                autoFocus
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setAnswering(false);
                }}
                placeholder="Client’s answer"
                aria-label="Client’s answer"
                className="min-w-0 flex-1 rounded-[8px] border border-line bg-canvas px-2.5 py-1.5 text-sm text-ink placeholder:text-subtle focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={!answer.trim()}
                className="rounded-[8px] bg-accent px-2.5 py-1.5 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-40"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setAnswering(false);
                  setAnswer("");
                }}
                className="text-xs text-muted hover:text-ink"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-4 text-xs font-medium">
              <button
                type="button"
                onClick={() => setAnswering(true)}
                className="text-accent transition hover:text-accent/80"
              >
                Record client answer
              </button>
              <button
                type="button"
                onClick={() => onResolve(finding.id)}
                className="text-muted transition hover:text-ink"
              >
                Mark resolved
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function QuestionRow({
  question,
  active,
  onHover,
  onEdit,
  onRemove,
}: {
  question: Question;
  active: boolean;
  onHover: (id: string | null) => void;
  onEdit: (text: string) => void;
  onRemove: () => void;
}) {
  return (
    <div
      onMouseEnter={() => question.sourceId && onHover(question.sourceId)}
      onMouseLeave={() => onHover(null)}
      className={`group flex items-start gap-2.5 rounded-[10px] px-2.5 py-2 transition-colors ${active ? "bg-white/[0.04]" : ""
        }`}
    >
      <div className="min-w-0 flex-1">
        <EditableLine value={question.text} onSave={onEdit} className="text-sm text-ink" />
        {question.group === "vague" && (
          <span className="mt-1 inline-flex rounded-full border border-unclear/30 bg-unclear/10 px-2 py-px text-[11px] text-unclear">
            Vague term
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove question"
        className="mt-0.5 shrink-0 rounded-md p-0.5 text-subtle opacity-0 transition hover:text-risk focus-visible:opacity-100 group-hover:opacity-100"
      >
        <X size={14} />
      </button>
    </div>
  );
}

function ResolvedRow({ finding }: { finding: Finding }) {
  const heading = finding.kind === "unclear" ? `“${finding.quote}”` : finding.title;
  return (
    <div className="px-2.5 py-2">
      <p className="text-sm text-muted line-through decoration-subtle">{heading}</p>
      {finding.answer ? (
        <p className="mt-0.5 text-xs text-confirmed">Client answer: {finding.answer}</p>
      ) : (
        <p className="mt-0.5 text-xs text-subtle">Marked resolved by the team</p>
      )}
    </div>
  );
}
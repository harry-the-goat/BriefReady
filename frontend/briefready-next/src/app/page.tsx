"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Download,
  RotateCcw,
} from "lucide-react";
import {
  EXAMPLES,
  analyze,
  fromBackend,
  nid,
  scoreOf,
  type Analysis,
  type Deliverable,
  type Finding,
  type Question,
  type Status,
} from "@/lib/analyzer";
import { analyzeRequest, getProject, listProjects, saveApprovedEdit, type ProjectSummary } from "@/lib/api";
import {
  SECTION_TITLES,
  applyResolution,
  buildDocument,
  setBlockText,
  toEmail,
  type Block,
  type DocSection,
  type SectionId,
} from "@/lib/document";
import RequestInput from "@/components/workspace/RequestInput";
import SummaryStrip from "@/components/workspace/SummaryStrip";
import DraftEditor, { SECTION_ICON } from "@/components/workspace/DraftEditor";
import SourceEvidence from "@/components/workspace/SourceEvidence";
import ReviewSidebar from "@/components/workspace/ReviewSidebar";
import BrandMark from "@/components/workspace/BrandMark";
import PrintReport from "@/components/PrintReport";

export default function BriefReadyPage() {
  const [input, setInput] = useState("");
  const [analyzedText, setAnalyzedText] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [sections, setSections] = useState<DocSection[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);

  // hoverId follows the mouse; pinnedId is set by clicking an evidence reference.
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  const [requestOpen, setRequestOpen] = useState(true);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [exampleIndex, setExampleIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [snapshotId, setSnapshotId] = useState<number | null>(null);

  useEffect(() => {
    listProjects().then(setProjects).catch(() => {});
  }, []);

  useEffect(() => {
    if (status !== "ready" || projectId === null || snapshotId === null || !analysis) return;
    const timer = window.setTimeout(() => {
      saveApprovedEdit(projectId, snapshotId, { sections, deliverables, questions })
        .catch(() => setToast("Could not save edits. Check the backend connection."));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [status, projectId, snapshotId, analysis, sections, deliverables, questions]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const stats = useMemo(() => (analysis ? scoreOf(analysis) : null), [analysis]);

  const findings = useMemo<Record<string, Finding>>(() => {
    const map: Record<string, Finding> = {};
    if (analysis) {
      for (const f of [...analysis.confirmed, ...analysis.unclear, ...analysis.missing]) map[f.id] = f;
    }
    return map;
  }, [analysis]);

  const wordCount = input.trim() ? input.trim().split(/\s+/).length : 0;
  const vagueCount = useMemo(() => (input.trim() ? analyze(input).analysis.unclear.length : 0), [input]);
  const activeId = hoverId ?? pinnedId;
  const stale = status === "ready" && input !== analyzedText;
  const ready = status === "ready" && analysis !== null;

  async function handleAnalyze() {
    if (!input.trim()) {
      setToast("Paste a client request first.");
      return;
    }
    const snapshot = input;
    setStatus("loading");
    setHoverId(null);
    setPinnedId(null);
    setSourceOpen(false);
    try {
      const response = await analyzeRequest(snapshot, projectId ?? undefined);
      const r = fromBackend(response);
      setProjectId(response.project_id);
      setSnapshotId(response.snapshot_id);
      setAnalyzedText(snapshot);
      setAnalysis(r.analysis);
      setSections(buildDocument(snapshot, r.analysis));
      setDeliverables(r.deliverables);
      setQuestions(r.questions);
      setStatus("ready");
      setRequestOpen(false);
      listProjects().then(setProjects).catch(() => {});
      setToast(`Analysis saved (${response.engine_source} engine).`);
    } catch (error) {
      setStatus(analysis ? "ready" : "idle");
      setToast(error instanceof Error ? error.message : "Analysis failed. Try again.");
    }
  }

  async function openProject(id: number) {
    setStatus("loading");
    try {
      const project = await getProject(id);
      const latest = project.snapshots[0];
      if (!latest) throw new Error("This project has no analysis yet.");
      const restored = fromBackend(latest.verified_payload);
      const saved = project.approved_edit?.edited_brief ?? {};
      const savedSections = saved.sections;
      const savedDeliverables = saved.deliverables;
      const savedQuestions = saved.questions;
      setProjectId(id);
      setSnapshotId(latest.id);
      setInput(latest.original_text);
      setAnalyzedText(latest.original_text);
      setAnalysis(restored.analysis);
      setSections(Array.isArray(savedSections) ? savedSections as DocSection[] : buildDocument(latest.original_text, restored.analysis));
      setDeliverables(Array.isArray(savedDeliverables) ? savedDeliverables as Deliverable[] : restored.deliverables);
      setQuestions(Array.isArray(savedQuestions) ? savedQuestions as Question[] : restored.questions);
      setStatus("ready");
      setRequestOpen(false);
      setToast(`Opened ${project.title}.`);
    } catch (error) {
      setStatus(analysis ? "ready" : "idle");
      setToast(error instanceof Error ? error.message : "Could not open project.");
    }
  }

  function loadNextExample() {
    const example = EXAMPLES[exampleIndex % EXAMPLES.length];
    setExampleIndex((i) => i + 1);
    setInput(example.text);
    setRequestOpen(true);
  }

  function reset() {
    setInput("");
    setAnalyzedText("");
    setStatus("idle");
    setAnalysis(null);
    setSections([]);
    setDeliverables([]);
    setQuestions([]);
    setProjectId(null);
    setSnapshotId(null);
    setHoverId(null);
    setPinnedId(null);
    setSourceOpen(false);
    setRequestOpen(true);
  }

  function pick(id: string) {
    setPinnedId((p) => (p === id ? null : id));
  }

  function openEvidence(id: string) {
    setPinnedId(id);
    setSourceOpen(true);
    requestAnimationFrame(() =>
      document.getElementById("source-evidence")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  }

  function focusTarget(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function resolve(id: string, answer?: string) {
    if (!analysis) return;
    const target = [...analysis.unclear, ...analysis.missing].find((f) => f.id === id);
    if (!target) return;
    const mark = (list: Finding[]) => list.map((f) => (f.id === id ? { ...f, resolved: true, answer } : f));
    setAnalysis({ ...analysis, unclear: mark(analysis.unclear), missing: mark(analysis.missing) });
    setSections((prev) => applyResolution(prev, target, answer));
    setQuestions((prev) => prev.filter((q) => q.sourceId !== id));
    setHoverId(null);
    if (pinnedId === id) setPinnedId(null);
    setToast(answer ? "Answer added to the brief." : "Marked resolved.");
  }

  function editBlock(section: SectionId, blockId: string, text: string) {
    setSections((prev) =>
      prev.map((s) =>
        s.id !== section ? s : { ...s, blocks: s.blocks.map((b) => (b.id === blockId ? setBlockText(b, text) : b)) }
      )
    );
  }

  function deleteBlock(section: SectionId, blockId: string) {
    setSections((prev) =>
      prev.map((s) => (s.id !== section ? s : { ...s, blocks: s.blocks.filter((b) => b.id !== blockId) }))
    );
  }

  function addBlock(section: SectionId) {
    const block: Block = {
      id: nid("b"),
      text: "",
      tone: "team",
      prompt: "Write a line for this section.",
    };
    setSections((prev) => prev.map((s) => (s.id !== section ? s : { ...s, blocks: [...s.blocks, block] })));
  }

  function toggleDeliverable(id: string) {
    setDeliverables((d) => d.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));
  }
  function editDeliverable(id: string, text: string) {
    setDeliverables((d) => d.map((x) => (x.id === id ? { ...x, text } : x)));
  }
  function removeDeliverable(id: string) {
    setDeliverables((d) => d.filter((x) => x.id !== id));
  }
  function addDeliverable(text = "New deliverable") {
    setDeliverables((d) => [...d, { id: nid("d"), text, done: false, tag: "Needs decision" }]);
  }

  function editQuestion(id: string, text: string) {
    setQuestions((q) => q.map((x) => (x.id === id ? { ...x, text } : x)));
  }
  function removeQuestion(id: string) {
    setQuestions((q) => q.filter((x) => x.id !== id));
  }
  function addQuestion(text = "New question for the client?") {
    setQuestions((q) => [...q, { id: nid("q"), text, group: "logistics" }]);
  }

  async function writeClipboard(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text);
      setToast(message);
    } catch {
      setToast("Copy failed. Select the text and copy it manually.");
    }
  }

  function exportPdf() {
    if (analysis) window.print();
  }

  async function copyEmail() {
    if (questions.length > 0) await writeClipboard(toEmail(questions), "Client email copied.");
  }

  async function copyQuestions() {
    if (questions.length === 0) return;
    await writeClipboard(questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n"), "Questions copied.");
  }

  return (
    <div className="relative min-h-screen text-ink">
      <div aria-hidden className="ambient pointer-events-none fixed inset-0 -z-10" />

      <header className="glass-nav sticky top-0 z-40">
        <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 py-3 lg:px-8">
          <div className="group flex items-center gap-3">
            <BrandMark size={32} />
            <div className="leading-tight">
              <p className="text-[15px] font-semibold">BriefReady</p>
              <p className="hidden text-xs text-muted sm:block">Evidence-backed draft briefs</p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <select
              aria-label="Open saved project"
              value={projectId ?? ""}
              onChange={(event) => event.target.value && void openProject(Number(event.target.value))}
              className="h-9 max-w-48 rounded-[10px] border border-line bg-canvas px-2 text-xs text-muted"
            >
              <option value="">Saved projects</option>
              {projects.map((project) => <option key={project.id} value={project.id}>{project.title} · {project.snapshot_count}</option>)}
            </select>
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-sm text-muted transition duration-200 hover:-translate-y-px hover:bg-white/[0.05] hover:text-ink"
            >
              <RotateCcw size={14} /> Reset
            </button>

            <button
              type="button"
              disabled={!analysis}
              onClick={exportPdf}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-[10px] bg-accent px-3.5 text-sm font-semibold text-accent-ink transition duration-200 hover:-translate-y-px hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download size={15} /> Export PDF
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 pb-16 pt-6 lg:px-8">
        {status !== "ready" && (
          <section className="fade-up max-w-3xl pt-4 sm:pt-8">
            <h1 className="text-[34px] font-semibold leading-[1.1] tracking-tight text-ink sm:text-[46px]">
              From client request to clear brief.
            </h1>
            <p className="mt-4 max-w-[60ch] text-[16px] leading-7 text-muted">
              Paste a client message. BriefReady separates what was confirmed from what is vague or missing, so
              you know exactly what to ask before work begins.
            </p>
          </section>
        )}

        {/* Request input */}
        <RequestInput
          value={input}
          onChange={setInput}
          status={status}
          stale={stale}
          expanded={requestOpen}
          onToggle={() => setRequestOpen((o) => !o)}
          preview={analyzedText}
          wordCount={wordCount}
          vagueCount={vagueCount}
          examples={EXAMPLES}
          onPickExample={(text) => {
            setInput(text);
            setRequestOpen(true);
          }}
          onLoadNext={loadNextExample}
          onAnalyze={handleAnalyze}
        />

        {/* Analysis overview */}
        <SummaryStrip stats={stats} onSelect={focusTarget} />

        {/* Brief and review */}
        {ready && analysis ? (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
            <div className="min-w-0 space-y-5">
              <DraftEditor
                sections={sections}
                deliverables={deliverables}
                findings={findings}
                activeId={activeId}
                onHover={setHoverId}
                onEvidence={openEvidence}
                onEditBlock={editBlock}
                onDeleteBlock={deleteBlock}
                onAddBlock={addBlock}
                onToggleDeliverable={toggleDeliverable}
                onEditDeliverable={editDeliverable}
                onRemoveDeliverable={removeDeliverable}
                onAddDeliverable={addDeliverable}
              />
              <SourceEvidence
                text={analyzedText}
                analysis={analysis}
                sections={sections}
                open={sourceOpen}
                onToggle={() => setSourceOpen((o) => !o)}
                activeId={activeId}
                onHover={setHoverId}
                onPick={pick}
              />
            </div>

            <div className="lg:sticky lg:top-[84px] lg:h-[calc(100vh-108px)]">
              <ReviewSidebar
                analysis={analysis}
                questions={questions}
                activeId={activeId}
                onHover={setHoverId}
                onResolve={resolve}
                onEditQuestion={editQuestion}
                onRemoveQuestion={removeQuestion}
                onAddQuestion={addQuestion}
                onCopyEmail={copyEmail}
                onCopyQuestions={copyQuestions}
              />
            </div>
          </div>
        ) : (
          <section className="glass rounded-[14px] p-6 sm:p-8">
            {status === "loading" ? (
              <div aria-busy="true" aria-live="polite">
                <p className="font-document text-[20px] text-ink">Building the brief…</p>
                <p className="mt-1 text-sm text-muted">Reading the request and separating what it states from what it leaves open.</p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="shimmer h-16 rounded-[12px] border border-line" />
                  ))}
                </div>
              </div>
            ) : (
              <>
                <p className="font-document text-[20px] text-ink">Your draft brief appears here.</p>
                <p className="mt-1 max-w-[60ch] text-sm text-muted">
                  The brief is built only from what the request says. Missing details stay blank until the client
                  answers.
                </p>
                <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {(Object.keys(SECTION_TITLES) as SectionId[]).map((id) => {
                    const Icon = SECTION_ICON[id];
                    return (
                      <li
                        key={id}
                        className="flex items-center gap-3 rounded-[12px] border border-dashed border-line px-3.5 py-3 text-sm text-subtle"
                      >
                        <Icon size={16} className="shrink-0" />
                        {SECTION_TITLES[id]}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        )}
      </main>

      {ready && stats && (
        <PrintReport
          title={projects.find((project) => project.id === projectId)?.title ?? "Project brief"}
          stats={stats}
          analysis={analysis}
          sections={sections}
          deliverables={deliverables}
          questions={questions}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="glass fade-up fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-[12px] px-4 py-2.5 text-sm font-medium text-ink shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

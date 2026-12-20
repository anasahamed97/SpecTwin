"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ProjectBriefPanel } from "@/components/ProjectBriefPanel";
import { RequirementsList } from "@/components/RequirementsList";
import { SpeechPlaybackControls } from "@/components/SpeechPlaybackControls";
import { generateBriefMarkdown } from "@/lib/brief/generateBriefMarkdown";
import {
  AnalysisResult,
  DeliverableSourceType,
  PriorityLevel,
  ProjectBrief,
  RequirementCategory,
  RequirementClassification,
} from "@/lib/schemas/analysis";
import { useSpeechSynthesisController } from "@/lib/voice/useSpeechSynthesis";
import {
  buildQuestionsSpeechChunks,
  chunkTextIntoSentences,
  markdownToSpeechText,
} from "@/lib/voice/voiceHelpers";

type ReviewTab =
  | "requirements"
  | "ambiguities"
  | "contradictions"
  | "missingDecisions"
  | "questions"
  | "deliverables"
  | "brief";

const PRIORITY_BADGE_STYLES: Record<PriorityLevel, string> = {
  High: "border-red-700/60 bg-red-950/50 text-red-300",
  Medium: "border-amber-700/60 bg-amber-950/50 text-amber-300",
  Low: "border-slate-700 bg-slate-800 text-slate-300",
};

interface ReviewPanelsProps {
  analysis: AnalysisResult;
  speechCancelSignal?: number;
  activeHighlightQuote?: string | null;
  onHighlightQuote?: (quote: string | null) => void;
  onActiveTabChange?: (tab: ReviewTab) => void;
  onEditRequirement: (
    id: string,
    patch: { description?: string; sourceQuote?: string }
  ) => void;
  onChangeRequirementClassification: (
    id: string,
    classification: RequirementClassification
  ) => void;
  onAddRequirement: (input: {
    description: string;
    sourceQuote: string;
    category: RequirementCategory;
    classification: RequirementClassification;
  }) => void;
  onRemoveRequirement: (id: string) => void;
  onToggleDecisionResolved: (decisionId: string) => void;
  onEditQuestion: (
    id: string,
    patch: { question?: string; reason?: string }
  ) => void;
  onChangeQuestionPriority: (id: string, priority: PriorityLevel) => void;
  onAddQuestion: (input: {
    question: string;
    reason: string;
    priority: PriorityLevel;
  }) => void;
  onRemoveQuestion: (id: string) => void;
  onToggleDeliverableCompleted: (deliverableId: string) => void;
  onEditDeliverable: (id: string, description: string) => void;
  onAddDeliverable: (input: {
    description: string;
    sourceType: DeliverableSourceType;
  }) => void;
  onRemoveDeliverable: (id: string) => void;
  onUpdateBrief: (patch: Partial<ProjectBrief>) => void;
}

export function ReviewPanels({
  analysis,
  speechCancelSignal = 0,
  activeHighlightQuote = null,
  onHighlightQuote,
  onActiveTabChange,
  onEditRequirement,
  onChangeRequirementClassification,
  onAddRequirement,
  onRemoveRequirement,
  onToggleDecisionResolved,
  onEditQuestion,
  onChangeQuestionPriority,
  onAddQuestion,
  onRemoveQuestion,
  onToggleDeliverableCompleted,
  onEditDeliverable,
  onAddDeliverable,
  onRemoveDeliverable,
  onUpdateBrief,
}: ReviewPanelsProps) {
  const [activeTab, setActiveTab] = useState<ReviewTab>("requirements");
  const speech = useSpeechSynthesisController();
  const stopSpeech = speech.stop;

  const briefMarkdown = useMemo(
    () => generateBriefMarkdown(analysis),
    [analysis]
  );
  const questionsFingerprint = useMemo(
    () =>
      JSON.stringify(
        analysis.clarificationQuestions.map((q) => [q.id, q.priority, q.question])
      ),
    [analysis.clarificationQuestions]
  );
  const spokenQuestionsFingerprintRef = useRef<string | null>(null);
  const spokenBriefRef = useRef<string | null>(null);

  // Stop speech when parent signals New analysis / Analyse
  useEffect(() => {
    if (speechCancelSignal > 0) {
      stopSpeech();
    }
  }, [speechCancelSignal, stopSpeech]);

  // Stop speech if the currently read questions or brief are edited mid-playback
  useEffect(() => {
    if (
      speech.activeSessionId === "questions" &&
      spokenQuestionsFingerprintRef.current !== null &&
      spokenQuestionsFingerprintRef.current !== questionsFingerprint
    ) {
      spokenQuestionsFingerprintRef.current = null;
      stopSpeech();
    }
  }, [questionsFingerprint, speech.activeSessionId, stopSpeech]);

  useEffect(() => {
    if (
      speech.activeSessionId === "brief" &&
      spokenBriefRef.current !== null &&
      spokenBriefRef.current !== briefMarkdown
    ) {
      spokenBriefRef.current = null;
      stopSpeech();
    }
  }, [briefMarkdown, speech.activeSessionId, stopSpeech]);

  function handleTabChange(nextTab: ReviewTab) {
    if (nextTab !== activeTab) {
      stopSpeech();
      spokenQuestionsFingerprintRef.current = null;
      spokenBriefRef.current = null;
      onHighlightQuote?.(null);
      setActiveTab(nextTab);
      onActiveTabChange?.(nextTab);
    }
  }

  function handleReadQuestionsAloud() {
    const chunks = buildQuestionsSpeechChunks(analysis.clarificationQuestions);
    spokenQuestionsFingerprintRef.current = questionsFingerprint;
    spokenBriefRef.current = null;
    speech.speak("questions", chunks);
  }

  function handleReadBriefAloud() {
    const spokenText = markdownToSpeechText(briefMarkdown);
    const chunks = chunkTextIntoSentences(spokenText);
    spokenBriefRef.current = briefMarkdown;
    spokenQuestionsFingerprintRef.current = null;
    speech.speak("brief", chunks);
  }

  // Client Questions edit/add state
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null
  );
  const [editQText, setEditQText] = useState("");
  const [editQReason, setEditQReason] = useState("");
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [newQText, setNewQText] = useState("");
  const [newQReason, setNewQReason] = useState("");
  const [newQPriority, setNewQPriority] = useState<PriorityLevel>("High");

  // Deliverables edit/add state
  const [editingDeliverableId, setEditingDeliverableId] = useState<
    string | null
  >(null);
  const [editDelText, setEditDelText] = useState("");
  const [showAddDeliverable, setShowAddDeliverable] = useState(false);
  const [newDelText, setNewDelText] = useState("");
  const [newDelSourceType, setNewDelSourceType] =
    useState<DeliverableSourceType>("Suggested");

  const tabs: Array<{ id: ReviewTab; label: string; count?: number }> = [
    {
      id: "requirements",
      label: "Requirements",
      count: analysis.requirements.length,
    },
    {
      id: "ambiguities",
      label: "Ambiguities",
      count: analysis.ambiguities.length,
    },
    {
      id: "contradictions",
      label: "Contradictions",
      count: analysis.contradictions.length,
    },
    {
      id: "missingDecisions",
      label: "Missing Decisions",
      count: analysis.missingDecisions.length,
    },
    {
      id: "questions",
      label: "Client Questions",
      count: analysis.clarificationQuestions.length,
    },
    {
      id: "deliverables",
      label: "Deliverables",
      count: analysis.deliverables.length,
    },
    {
      id: "brief",
      label: "Project Brief",
    },
  ];

  function handleAddQuestionSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!newQText.trim()) return;
    onAddQuestion({
      question: newQText.trim(),
      reason: newQReason.trim() || "Added during requirement review.",
      priority: newQPriority,
    });
    setNewQText("");
    setNewQReason("");
    setShowAddQuestion(false);
  }

  function handleAddDeliverableSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!newDelText.trim()) return;
    onAddDeliverable({
      description: newDelText.trim(),
      sourceType: newDelSourceType,
    });
    setNewDelText("");
    setShowAddDeliverable(false);
  }

  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-10 -mx-1 bg-[var(--bg-base)]/95 px-1 pb-2.5 pt-1 backdrop-blur">
        <div
          role="tablist"
          aria-label="Analysis review sections"
          className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-[var(--border-subtle)] pb-2.5"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.id)}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  isActive
                    ? "border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--info)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-raised)] text-[var(--text-muted)] hover:border-[var(--border-default)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                      isActive
                        ? "bg-blue-500/25 text-blue-100"
                        : "bg-slate-800 text-[var(--text-secondary)]"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-1 top-1 h-[40px] w-8 bg-gradient-to-l from-[var(--bg-base)] to-transparent sm:hidden"
        />
      </div>

      {activeTab === "requirements" && (
        <RequirementsList
          requirements={analysis.requirements}
          activeHighlightQuote={activeHighlightQuote}
          onHighlightQuote={onHighlightQuote}
          onEditRequirement={onEditRequirement}
          onChangeClassification={onChangeRequirementClassification}
          onAddRequirement={onAddRequirement}
          onRemoveRequirement={onRemoveRequirement}
        />
      )}

      {activeTab === "ambiguities" && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Detected Ambiguities
            </h3>
            <p className="text-xs text-slate-400">
              Vague or subjective terms merged from AI analysis and
              deterministic keyword checks.
            </p>
          </div>

          {analysis.ambiguities.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
              No vague or ambiguous expressions detected in this request.
            </div>
          ) : (
            <div className="space-y-3">
              {analysis.ambiguities.map((amb) => (
                <article
                  key={amb.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-4"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-amber-300">
                        {amb.id}
                      </span>
                      <span className="rounded-md border border-amber-700/60 bg-amber-950/40 px-2.5 py-0.5 font-mono text-xs text-amber-200">
                        &ldquo;{amb.phrase}&rdquo;
                      </span>
                    </div>
                    {amb.relatedRequirementId && (
                      <span className="font-mono text-xs text-slate-400">
                        Related: {amb.relatedRequirementId}
                      </span>
                    )}
                  </div>

                  <dl className="mt-2 space-y-2 text-xs">
                    <div>
                      <dt className="font-semibold text-slate-300">
                        Why it is ambiguous
                      </dt>
                      <dd className="mt-0.5 text-slate-400">{amb.reason}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-300">
                        Information needed
                      </dt>
                      <dd className="mt-0.5 text-slate-400">
                        {amb.informationNeeded}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                      <dt className="font-semibold text-blue-300">
                        Suggested clarification
                      </dt>
                      <dd className="mt-0.5 text-slate-300">
                        {amb.suggestedClarification}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "contradictions" && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Potential Contradictions
            </h3>
            <p className="text-xs text-slate-400">
              Conflicting statements flagged for human verification.
            </p>
          </div>

          {analysis.contradictions.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
              No contradictory requirements detected.
            </div>
          ) : (
            <div className="space-y-3">
              {analysis.contradictions.map((con) => (
                <article
                  key={con.id}
                  className="rounded-xl border border-amber-800/50 bg-slate-900/70 p-4"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-red-300">
                        {con.id}
                      </span>
                      <span className="rounded-full border border-amber-700/60 bg-amber-950/50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                        Suggestion: requires human review
                      </span>
                    </div>
                    <span className="font-mono text-xs text-slate-400">
                      {con.requirementIds.join(" vs ")}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-300">
                    {con.explanation}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "missingDecisions" && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Missing Decisions
            </h3>
            <p className="text-xs text-slate-400">
              Unspecified decisions required before implementation. Resolved
              decisions remain visible in the Project Brief marked as resolved.
            </p>
          </div>

          {analysis.missingDecisions.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
              No missing decisions identified.
            </div>
          ) : (
            <div className="space-y-2.5">
              {analysis.missingDecisions.map((dec) => (
                <div
                  key={dec.id}
                  className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                    dec.resolved
                      ? "border-emerald-800/50 bg-emerald-950/20"
                      : "border-slate-800 bg-slate-900/70"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-blue-300">
                        {dec.id}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          PRIORITY_BADGE_STYLES[dec.priority]
                        }`}
                      >
                        {dec.priority}
                      </span>
                      {dec.relatedRequirementId && (
                        <span className="font-mono text-xs text-slate-400">
                          Related: {dec.relatedRequirementId}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-sm ${
                        dec.resolved
                          ? "text-slate-400 line-through"
                          : "text-slate-100"
                      }`}
                    >
                      {dec.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleDecisionResolved(dec.id)}
                    aria-pressed={dec.resolved}
                    className={`min-h-[36px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      dec.resolved
                        ? "border-emerald-700/60 bg-emerald-900/40 text-emerald-200 hover:bg-emerald-900/60"
                        : "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                    }`}
                  >
                    {dec.resolved ? "Resolved ✓" : "Mark Resolved"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "questions" && (
        <section className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                Client Clarification Questions
              </h3>
              <p className="text-xs text-slate-400">
                Edit, reprioritise, add, or remove questions. Sorted High, then
                Medium, then Low.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {speech.isSupported &&
                (speech.activeSessionId === "questions" &&
                speech.status !== "idle" ? (
                  <SpeechPlaybackControls
                    status={speech.status}
                    onPause={speech.pause}
                    onResume={speech.resume}
                    onStop={() => {
                      spokenQuestionsFingerprintRef.current = null;
                      speech.stop();
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={handleReadQuestionsAloud}
                    disabled={analysis.clarificationQuestions.length === 0}
                    className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Read questions aloud
                  </button>
                ))}
              <button
                type="button"
                onClick={() => setShowAddQuestion((prev) => !prev)}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-blue-500/50 bg-blue-600/20 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-600/30"
              >
                {showAddQuestion ? "Cancel" : "+ Add Question"}
              </button>
            </div>
          </div>
          {speech.error && speech.activeSessionId === "questions" && (
            <p role="alert" className="text-xs text-red-300">
              {speech.error}
            </p>
          )}

          {showAddQuestion && (
            <form
              onSubmit={handleAddQuestionSubmit}
              className="space-y-3 rounded-xl border border-blue-800/50 bg-slate-900/90 p-4"
            >
              <input
                type="text"
                value={newQText}
                onChange={(e) => setNewQText(e.target.value)}
                placeholder="Client clarification question..."
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={newQReason}
                  onChange={(e) => setNewQReason(e.target.value)}
                  placeholder="Reason for asking..."
                  className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
                <select
                  value={newQPriority}
                  onChange={(e) =>
                    setNewQPriority(e.target.value as PriorityLevel)
                  }
                  aria-label="New question priority"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
                >
                  <option value="High">High Priority</option>
                  <option value="Medium">Medium Priority</option>
                  <option value="Low">Low Priority</option>
                </select>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                >
                  Save Question
                </button>
              </div>
            </form>
          )}

          {analysis.clarificationQuestions.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
              No clarification questions generated.
            </div>
          ) : (
            <div className="space-y-3">
              {analysis.clarificationQuestions.map((q) => {
                const isEditing = editingQuestionId === q.id;
                return (
                  <article
                    key={q.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/70 p-4"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-blue-300">
                          {q.id}
                        </span>
                        <select
                          aria-label={`Priority for ${q.id}`}
                          value={q.priority}
                          onChange={(e) =>
                            onChangeQuestionPriority(
                              q.id,
                              e.target.value as PriorityLevel
                            )
                          }
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold focus:outline-none ${
                            PRIORITY_BADGE_STYLES[q.priority]
                          }`}
                        >
                          <option value="High" className="bg-slate-900">
                            High Priority
                          </option>
                          <option value="Medium" className="bg-slate-900">
                            Medium Priority
                          </option>
                          <option value="Low" className="bg-slate-900">
                            Low Priority
                          </option>
                        </select>
                        {q.origin === "user" && (
                          <span className="rounded-md border border-blue-700/60 bg-blue-950/50 px-2 py-0.5 text-[11px] text-blue-200">
                            Added by you
                          </span>
                        )}
                        {q.edited && (
                          <span className="rounded-md border border-purple-700/60 bg-purple-950/50 px-2 py-0.5 text-[11px] text-purple-200">
                            Edited
                          </span>
                        )}
                      </div>
                      {q.relatedRequirementId && (
                        <span className="font-mono text-xs text-slate-400">
                          Related: {q.relatedRequirementId}
                        </span>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editQText}
                          onChange={(e) => setEditQText(e.target.value)}
                          className="w-full rounded-lg border border-blue-500/60 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={editQReason}
                          onChange={(e) => setEditQReason(e.target.value)}
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-300 focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (!editQText.trim()) return;
                              onEditQuestion(q.id, {
                                question: editQText.trim(),
                                reason: editQReason.trim(),
                              });
                              setEditingQuestionId(null);
                            }}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingQuestionId(null)}
                            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-medium text-slate-100">
                          {q.question}
                        </p>
                        <p className="mt-1.5 text-xs text-slate-400">
                          Reason: {q.reason}
                        </p>
                      </>
                    )}

                    <div className="mt-3 flex justify-end gap-2 border-t border-slate-800/80 pt-2.5">
                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQuestionId(q.id);
                            setEditQText(q.question);
                            setEditQReason(q.reason);
                          }}
                          className="rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                        >
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveQuestion(q.id)}
                        className="rounded-md border border-red-900/60 bg-red-950/30 px-2.5 py-1 text-xs text-red-300 hover:bg-red-950/60"
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === "deliverables" && (
        <section className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                Deliverables Checklist
              </h3>
              <p className="text-xs text-slate-400">
                Distinguishes Explicit client requests from Suggested
                deliverables (not client-approved).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddDeliverable((prev) => !prev)}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-blue-500/50 bg-blue-600/20 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-600/30"
            >
              {showAddDeliverable ? "Cancel" : "+ Add Deliverable"}
            </button>
          </div>

          {showAddDeliverable && (
            <form
              onSubmit={handleAddDeliverableSubmit}
              className="space-y-3 rounded-xl border border-blue-800/50 bg-slate-900/90 p-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={newDelText}
                  onChange={(e) => setNewDelText(e.target.value)}
                  placeholder="Deliverable description..."
                  required
                  className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
                <select
                  value={newDelSourceType}
                  onChange={(e) =>
                    setNewDelSourceType(
                      e.target.value as DeliverableSourceType
                    )
                  }
                  aria-label="New deliverable source type"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
                >
                  <option value="Suggested">Suggested (not approved)</option>
                  <option value="Explicit">Explicit</option>
                </select>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                >
                  Save Deliverable
                </button>
              </div>
            </form>
          )}

          {analysis.deliverables.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
              No deliverables extracted.
            </div>
          ) : (
            <div className="space-y-2.5">
              {analysis.deliverables.map((del) => {
                const isEditing = editingDeliverableId === del.id;
                return (
                  <div
                    key={del.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition-colors hover:border-slate-700"
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={del.completed}
                        onChange={() => onToggleDeliverableCompleted(del.id)}
                        aria-label={`Mark ${del.id} completed`}
                        className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-950 text-blue-500 focus:ring-blue-500"
                      />
                      <div className="flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-blue-300">
                            {del.id}
                          </span>
                          {del.sourceType === "Explicit" ? (
                            <span className="rounded-full border border-emerald-700/60 bg-emerald-950/50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                              Explicit
                            </span>
                          ) : (
                            <span className="rounded-full border border-dashed border-amber-700/60 bg-amber-950/30 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                              Suggested (not client-approved)
                            </span>
                          )}
                          {del.origin === "user" && (
                            <span className="rounded-md border border-blue-700/60 bg-blue-950/50 px-2 py-0.5 text-[11px] text-blue-200">
                              Added by you
                            </span>
                          )}
                          {del.edited && (
                            <span className="rounded-md border border-purple-700/60 bg-purple-950/50 px-2 py-0.5 text-[11px] text-purple-200">
                              Edited
                            </span>
                          )}
                        </div>

                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editDelText}
                              onChange={(e) => setEditDelText(e.target.value)}
                              className="w-full rounded-lg border border-blue-500/60 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:outline-none"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (!editDelText.trim()) return;
                                  onEditDeliverable(del.id, editDelText.trim());
                                  setEditingDeliverableId(null);
                                }}
                                className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-500"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingDeliverableId(null)}
                                className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:bg-slate-800"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p
                            className={`text-sm ${
                              del.completed
                                ? "text-slate-400 line-through"
                                : "text-slate-100"
                            }`}
                          >
                            {del.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end gap-2 border-t border-slate-800/80 pt-2.5">
                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDeliverableId(del.id);
                            setEditDelText(del.description);
                          }}
                          className="rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                        >
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveDeliverable(del.id)}
                        className="rounded-md border border-red-900/60 bg-red-950/30 px-2.5 py-1 text-xs text-red-300 hover:bg-red-950/60"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === "brief" && (
        <ProjectBriefPanel
          analysis={analysis}
          onUpdateBrief={onUpdateBrief}
          speech={{
            isSupported: speech.isSupported,
            isActive:
              speech.activeSessionId === "brief" && speech.status !== "idle",
            status: speech.status,
            error:
              speech.activeSessionId === "brief" ? speech.error : null,
            onReadAloud: handleReadBriefAloud,
            onPause: speech.pause,
            onResume: speech.resume,
            onStop: () => {
              spokenBriefRef.current = null;
              speech.stop();
            },
          }}
        />
      )}
    </div>
  );
}

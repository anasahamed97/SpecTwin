"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { OverviewPanel } from "@/components/OverviewPanel";
import { ProjectBriefPanel } from "@/components/ProjectBriefPanel";
import { RequirementsList } from "@/components/RequirementsList";
import { SpeechMiniPlayer } from "@/components/SpeechMiniPlayer";
import { SpeechPlaybackControls } from "@/components/SpeechPlaybackControls";
import {
  Badge,
  Button,
  EmptyState,
  SectionHeader,
} from "@/components/ui/primitives";
import { generateBriefMarkdown } from "@/lib/brief/generateBriefMarkdown";
import {
  buildAmbiguitiesSpeechChunks,
  buildDeliverablesSpeechChunks,
  buildMissingDecisionsSpeechChunks,
  buildOverviewSpeechChunks,
  buildRequirementsSpeechChunks,
} from "@/lib/brief/overviewBuilders";
import {
  AnalysisResult,
  DeliverableSourceType,
  PriorityLevel,
  ProjectBrief,
  Requirement,
  RequirementCategory,
  RequirementClassification,
} from "@/lib/schemas/analysis";
import { useSpeechSynthesisController } from "@/lib/voice/useSpeechSynthesis";
import {
  buildQuestionsSpeechChunks,
  chunkTextIntoSentences,
  markdownToSpeechText,
} from "@/lib/voice/voiceHelpers";

export type ReviewTab =
  | "overview"
  | "requirements"
  | "ambiguities"
  | "contradictions"
  | "missingDecisions"
  | "questions"
  | "deliverables"
  | "brief";

const PRIORITY_TONE: Record<PriorityLevel, "missing" | "unclear" | "neutral"> = {
  High: "missing",
  Medium: "unclear",
  Low: "neutral",
};

interface ReviewMeta {
  modelUsed: string;
  fallbackUsed: boolean;
  totalDurationMs?: number;
}

interface ReviewPanelsProps {
  analysis: AnalysisResult;
  meta: ReviewMeta | null;
  isDemoMode: boolean;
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
  meta,
  isDemoMode,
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
  const [activeTab, setActiveTab] = useState<ReviewTab>("overview");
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

  useEffect(() => {
    if (speechCancelSignal > 0) {
      stopSpeech();
    }
  }, [speechCancelSignal, stopSpeech]);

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

  const tabs: Array<{ id: ReviewTab; label: string; count?: number }> = [
    { id: "overview", label: "Overview" },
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
    { id: "brief", label: "Project Brief" },
  ];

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

  function handleTabKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      handleTabChange(tabs[(index + 1) % tabs.length].id);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      handleTabChange(tabs[(index - 1 + tabs.length) % tabs.length].id);
    }
  }

  function handleListenOverview() {
    speech.speak("overview", buildOverviewSpeechChunks(analysis));
  }

  function handleReadRequirementsAloud(visibleRequirements: Requirement[]) {
    speech.speak(
      "requirements",
      buildRequirementsSpeechChunks(visibleRequirements)
    );
  }

  function handleReadAmbiguitiesAloud() {
    speech.speak(
      "ambiguities",
      buildAmbiguitiesSpeechChunks(analysis.ambiguities)
    );
  }

  function handleReadMissingDecisionsAloud() {
    speech.speak(
      "missingDecisions",
      buildMissingDecisionsSpeechChunks(analysis.missingDecisions)
    );
  }

  function handleReadDeliverablesAloud() {
    speech.speak(
      "deliverables",
      buildDeliverablesSpeechChunks(analysis.deliverables)
    );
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
      {/* Sticky horizontally scrollable tab bar */}
      <div className="sticky top-0 z-20 -mx-1 bg-[var(--bg-page)]/95 px-1 pb-2 pt-2 backdrop-blur-md">
        <div
          role="tablist"
          aria-label="Analysis review sections"
          className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-[var(--border-default)] pb-2.5"
        >
          {tabs.map((tab, index) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                  isActive
                    ? "border-[var(--ink)] bg-[var(--ink)] text-white shadow-sm"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--ink)]"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-[var(--bg-soft)] text-[var(--text-secondary)]"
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
          className="pointer-events-none absolute right-1 top-2 h-[42px] w-8 bg-gradient-to-l from-[var(--bg-page)] to-transparent sm:hidden"
        />
      </div>

      {activeTab === "overview" && (
        <OverviewPanel
          analysis={analysis}
          meta={meta}
          isDemoMode={isDemoMode}
          speechSupported={speech.isSupported}
          isSpeakingOverview={
            speech.activeSessionId === "overview" && speech.status !== "idle"
          }
          onListenOverview={handleListenOverview}
          onJumpToTab={handleTabChange}
        />
      )}

      {activeTab === "requirements" && (
        <RequirementsList
          requirements={analysis.requirements}
          activeHighlightQuote={activeHighlightQuote}
          onHighlightQuote={onHighlightQuote}
          speechSupported={speech.isSupported}
          onReadAloud={handleReadRequirementsAloud}
          onEditRequirement={onEditRequirement}
          onChangeClassification={onChangeRequirementClassification}
          onAddRequirement={onAddRequirement}
          onRemoveRequirement={onRemoveRequirement}
        />
      )}

      {activeTab === "ambiguities" && (
        <section className="animate-spectwin-in space-y-4">
          <SectionHeader
            title="Detected Ambiguities"
            description="Vague or subjective terms flagged from AI analysis and deterministic checks."
            actions={
              speech.isSupported && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={analysis.ambiguities.length === 0}
                  onClick={handleReadAmbiguitiesAloud}
                >
                  Read aloud
                </Button>
              )
            }
          />

          {analysis.ambiguities.length === 0 ? (
            <EmptyState
              title="No vague expressions detected"
              description="This request did not trigger any ambiguity warnings."
            />
          ) : (
            <div className="space-y-3">
              {analysis.ambiguities.map((amb) => (
                <article
                  key={amb.id}
                  className="rounded-[var(--radius-card)] border border-[var(--border-default)] border-l-4 border-l-[var(--unclear)] bg-[var(--bg-surface)] p-4 sm:p-5"
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[var(--unclear-text)]">
                        {amb.id}
                      </span>
                      <Badge tone="unclear">&ldquo;{amb.phrase}&rdquo;</Badge>
                    </div>
                    {amb.relatedRequirementId && (
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        Related: {amb.relatedRequirementId}
                      </span>
                    )}
                  </div>

                  <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                    <div className="rounded-xl bg-[var(--bg-page)] p-3">
                      <dt className="font-semibold text-[var(--ink)]">
                        Why it&apos;s vague
                      </dt>
                      <dd className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                        {amb.reason}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-[var(--accent-tint)]/60 p-3">
                      <dt className="font-semibold text-[var(--accent-hover)]">
                        What to ask
                      </dt>
                      <dd className="mt-1 leading-relaxed text-[var(--ink)]">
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
        <section className="animate-spectwin-in space-y-4">
          <SectionHeader
            title="Potential Contradictions"
            description="Conflicting statements flagged for human verification."
          />

          {analysis.contradictions.length === 0 ? (
            <EmptyState
              title="No contradictory requirements detected"
              description="Everything in this request looks internally consistent."
            />
          ) : (
            <div className="space-y-3">
              {analysis.contradictions.map((con) => (
                <article
                  key={con.id}
                  className="rounded-[var(--radius-card)] border border-[var(--unclear-border)] border-l-4 border-l-[var(--missing)] bg-[var(--bg-surface)] p-4 sm:p-5"
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[var(--missing-text)]">
                        {con.id}
                      </span>
                      <Badge tone="unclear">
                        Suggestion: requires human review
                      </Badge>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {con.requirementIds.join(" vs ")}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[var(--ink)]">
                    {con.explanation}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "missingDecisions" && (
        <section className="animate-spectwin-in space-y-4">
          <SectionHeader
            title="Missing Decisions"
            description="Open choices left unspecified by the client. Resolved items remain clearly marked in the Project Brief."
            actions={
              speech.isSupported && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={analysis.missingDecisions.length === 0}
                  onClick={handleReadMissingDecisionsAloud}
                >
                  Read aloud
                </Button>
              )
            }
          />

          {analysis.missingDecisions.length === 0 ? (
            <EmptyState
              title="No missing decisions identified"
              description="All major decisions appear to be covered."
            />
          ) : (
            <div className="space-y-2.5">
              {analysis.missingDecisions.map((dec) => (
                <div
                  key={dec.id}
                  className={`flex flex-col gap-3 rounded-[var(--radius-card)] border p-4 sm:flex-row sm:items-center sm:justify-between ${
                    dec.resolved
                      ? "border-[var(--confirmed-border)] bg-[var(--confirmed-tint)]/55"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)]"
                  }`}
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[var(--accent-hover)]">
                        {dec.id}
                      </span>
                      <Badge tone={PRIORITY_TONE[dec.priority]}>
                        {dec.priority} Priority
                      </Badge>
                      {dec.relatedRequirementId && (
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          Related: {dec.relatedRequirementId}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-sm font-medium ${
                        dec.resolved
                          ? "text-[var(--text-muted)] line-through"
                          : "text-[var(--ink)]"
                      }`}
                    >
                      {dec.description}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant={dec.resolved ? "secondary" : "primary"}
                    size="sm"
                    onClick={() => onToggleDecisionResolved(dec.id)}
                    aria-pressed={dec.resolved}
                    className={
                      dec.resolved
                        ? "border-[var(--confirmed-border)] bg-[var(--confirmed-tint)] text-[var(--confirmed-text)]"
                        : ""
                    }
                  >
                    {dec.resolved ? "Resolved ✓" : "Mark Resolved"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "questions" && (
        <section className="animate-spectwin-in space-y-4">
          <SectionHeader
            title="Client Clarification Questions"
            description="Edit, reprioritise, add, or remove questions. Sorted High, then Medium, then Low."
            actions={
              <>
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
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleReadQuestionsAloud}
                      disabled={analysis.clarificationQuestions.length === 0}
                    >
                      Read questions aloud
                    </Button>
                  ))}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAddQuestion((prev) => !prev)}
                  className="border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-hover)] hover:bg-indigo-100"
                >
                  {showAddQuestion ? "Cancel" : "+ Add Question"}
                </Button>
              </>
            }
          />

          {speech.error && speech.activeSessionId === "questions" && (
            <p
              role="alert"
              className="text-xs font-medium text-[var(--missing-text)]"
            >
              {speech.error}
            </p>
          )}

          {showAddQuestion && (
            <form
              onSubmit={handleAddQuestionSubmit}
              className="animate-spectwin-in space-y-3 rounded-[var(--radius-card)] border border-[var(--accent-border)] bg-[var(--bg-surface)] p-4"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <input
                type="text"
                value={newQText}
                onChange={(e) => setNewQText(e.target.value)}
                placeholder="Client clarification question..."
                required
                className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={newQReason}
                  onChange={(e) => setNewQReason(e.target.value)}
                  placeholder="Reason for asking..."
                  className="sm:col-span-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                <select
                  value={newQPriority}
                  onChange={(e) =>
                    setNewQPriority(e.target.value as PriorityLevel)
                  }
                  aria-label="New question priority"
                  className="min-h-[40px] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--ink)]"
                >
                  <option value="High">High Priority</option>
                  <option value="Medium">Medium Priority</option>
                  <option value="Low">Low Priority</option>
                </select>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm">
                  Save Question
                </Button>
              </div>
            </form>
          )}

          {analysis.clarificationQuestions.length === 0 ? (
            <EmptyState
              title="No clarification questions yet"
              description="Add a custom question if you want to confirm additional details with the client."
            />
          ) : (
            <div className="space-y-3">
              {analysis.clarificationQuestions.map((q) => {
                const isEditing = editingQuestionId === q.id;
                const badgeTone = PRIORITY_TONE[q.priority];
                return (
                  <article
                    key={q.id}
                    className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5"
                    style={{ boxShadow: "var(--shadow-card)" }}
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[var(--accent-hover)]">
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
                          className={`min-h-[28px] rounded-full border px-2.5 py-0.5 text-[11px] font-semibold focus:outline-none ${
                            badgeTone === "missing"
                              ? "border-[var(--missing-border)] bg-[var(--missing-tint)] text-[var(--missing-text)]"
                              : badgeTone === "unclear"
                              ? "border-[var(--unclear-border)] bg-[var(--unclear-tint)] text-[var(--unclear-text)]"
                              : "border-[var(--border-default)] bg-[var(--bg-soft)] text-[var(--text-secondary)]"
                          }`}
                        >
                          <option value="High" className="bg-white text-[#0F1226]">
                            High Priority
                          </option>
                          <option value="Medium" className="bg-white text-[#0F1226]">
                            Medium Priority
                          </option>
                          <option value="Low" className="bg-white text-[#0F1226]">
                            Low Priority
                          </option>
                        </select>
                        {q.origin === "user" && (
                          <Badge tone="accent">Added by you</Badge>
                        )}
                        {q.edited && <Badge tone="edited">Edited</Badge>}
                      </div>
                      {q.relatedRequirementId && (
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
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
                          className="w-full rounded-xl border border-[var(--accent-border)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--ink)] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={editQReason}
                          onChange={(e) => setEditQReason(e.target.value)}
                          className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-1.5 text-xs text-[var(--text-secondary)] focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              if (!editQText.trim()) return;
                              onEditQuestion(q.id, {
                                question: editQText.trim(),
                                reason: editQReason.trim(),
                              });
                              setEditingQuestionId(null);
                            }}
                          >
                            Save
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setEditingQuestionId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-[15px] font-semibold text-[var(--ink)]">
                          {q.question}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                          Reason: {q.reason}
                        </p>
                      </>
                    )}

                    <div className="mt-3 flex justify-end gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                      {!isEditing && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingQuestionId(q.id);
                            setEditQText(q.question);
                            setEditQReason(q.reason);
                          }}
                        >
                          Edit
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onRemoveQuestion(q.id)}
                        className="text-[var(--missing-text)] hover:bg-[var(--missing-tint)]"
                      >
                        Remove
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === "deliverables" && (
        <section className="animate-spectwin-in space-y-4">
          <SectionHeader
            title="Deliverables Checklist"
            description="Explicit items come directly from the client request. Suggested items are not client-approved until confirmed."
            actions={
              <>
                {speech.isSupported && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={analysis.deliverables.length === 0}
                    onClick={handleReadDeliverablesAloud}
                  >
                    Read aloud
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAddDeliverable((prev) => !prev)}
                  className="border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-hover)] hover:bg-indigo-100"
                >
                  {showAddDeliverable ? "Cancel" : "+ Add Deliverable"}
                </Button>
              </>
            }
          />

          {showAddDeliverable && (
            <form
              onSubmit={handleAddDeliverableSubmit}
              className="animate-spectwin-in space-y-3 rounded-[var(--radius-card)] border border-[var(--accent-border)] bg-[var(--bg-surface)] p-4"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={newDelText}
                  onChange={(e) => setNewDelText(e.target.value)}
                  placeholder="Deliverable description..."
                  required
                  className="sm:col-span-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                <select
                  value={newDelSourceType}
                  onChange={(e) =>
                    setNewDelSourceType(
                      e.target.value as DeliverableSourceType
                    )
                  }
                  aria-label="New deliverable source type"
                  className="min-h-[40px] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--ink)]"
                >
                  <option value="Suggested">Suggested (not approved)</option>
                  <option value="Explicit">Explicit</option>
                </select>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm">
                  Save Deliverable
                </Button>
              </div>
            </form>
          )}

          {analysis.deliverables.length === 0 ? (
            <EmptyState
              title="No deliverables listed"
              description="Add deliverables manually to track project scope."
            />
          ) : (
            <div className="space-y-2.5">
              {analysis.deliverables.map((del) => {
                const isEditing = editingDeliverableId === del.id;
                return (
                  <div
                    key={del.id}
                    className={`rounded-[var(--radius-card)] border p-4 transition-colors ${
                      del.sourceType === "Suggested"
                        ? "border-dashed border-[var(--unclear-border)] bg-[var(--unclear-tint)]/35"
                        : "border-[var(--border-default)] bg-[var(--bg-surface)]"
                    }`}
                    style={{ boxShadow: "var(--shadow-card)" }}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={del.completed}
                        onChange={() => onToggleDeliverableCompleted(del.id)}
                        aria-label={`Mark ${del.id} completed`}
                        className="mt-1 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
                      />
                      <div className="flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[var(--accent-hover)]">
                            {del.id}
                          </span>
                          {del.sourceType === "Explicit" ? (
                            <Badge tone="confirmed">Explicit</Badge>
                          ) : (
                            <Badge tone="dashed-warning">
                              Suggested (not client-approved)
                            </Badge>
                          )}
                          {del.origin === "user" && (
                            <Badge tone="accent">Added by you</Badge>
                          )}
                          {del.edited && <Badge tone="edited">Edited</Badge>}
                        </div>

                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editDelText}
                              onChange={(e) => setEditDelText(e.target.value)}
                              className="w-full rounded-xl border border-[var(--accent-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--ink)] focus:outline-none"
                            />
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  if (!editDelText.trim()) return;
                                  onEditDeliverable(del.id, editDelText.trim());
                                  setEditingDeliverableId(null);
                                }}
                              >
                                Save
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setEditingDeliverableId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <p
                            className={`text-sm font-medium ${
                              del.completed
                                ? "text-[var(--text-muted)] line-through"
                                : "text-[var(--ink)]"
                            }`}
                          >
                            {del.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                      {!isEditing && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingDeliverableId(del.id);
                            setEditDelText(del.description);
                          }}
                        >
                          Edit
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onRemoveDeliverable(del.id)}
                        className="text-[var(--missing-text)] hover:bg-[var(--missing-tint)]"
                      >
                        Remove
                      </Button>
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
            error: speech.activeSessionId === "brief" ? speech.error : null,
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

      {speech.isSupported && speech.activeLabel && speech.status !== "idle" && (
        <SpeechMiniPlayer
          label={speech.activeLabel}
          status={speech.status}
          rate={speech.rate}
          onRateChange={speech.setRate}
          onPause={speech.pause}
          onResume={speech.resume}
          onStop={() => {
            spokenQuestionsFingerprintRef.current = null;
            spokenBriefRef.current = null;
            speech.stop();
          }}
        />
      )}
    </div>
  );
}

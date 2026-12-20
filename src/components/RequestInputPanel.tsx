"use client";

import { useEffect, useRef, useState } from "react";
import { AnalysisLoadingSteps } from "@/components/AnalysisLoadingSteps";
import { EvidenceTextHighlighter } from "@/components/EvidenceTextHighlighter";
import { ReviewPanels } from "@/components/ReviewPanels";
import { Button } from "@/components/ui/primitives";
import {
  DEMO_ORIGINAL_REQUEST,
  DEMO_PROJECT_NAME,
  getDemoAnalysisResult,
} from "@/lib/demo/demoAnalysis";
import {
  SAMPLE_REQUESTS,
  SampleRequestOption,
} from "@/lib/demo/sampleRequests";
import { verifySourceQuote } from "@/lib/pipeline/processAnalysis";
import {
  AnalysisResult,
  DeliverableSourceType,
  MAX_PROJECT_NAME_LENGTH,
  MAX_REQUEST_LENGTH,
  MIN_REQUEST_LENGTH,
  PriorityLevel,
  ProjectBrief,
  RequirementCategory,
  RequirementClassification,
} from "@/lib/schemas/analysis";
import {
  clearWorkspaceFromStorage,
  loadWorkspaceFromStorage,
  saveWorkspaceToStorage,
} from "@/lib/storage/workspaceStorage";
import { useSpeechRecognition } from "@/lib/voice/useSpeechRecognition";
import {
  VOICE_LANGUAGE_OPTIONS,
  VoiceLanguageCode,
} from "@/lib/voice/voiceHelpers";

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

interface ApiErrorState {
  code: string;
  message: string;
  retryable: boolean;
}

interface AnalysisMeta {
  provider: string;
  modelUsed: string;
  fallbackUsed: boolean;
  retriedValidation: boolean;
  primaryDurationMs?: number;
  fallbackDurationMs?: number | null;
  totalDurationMs?: number;
}

function nextSequentialId(prefix: string, existingIds: string[]): string {
  let maxNum = 0;
  for (const id of existingIds) {
    const match = id.match(new RegExp(`^${prefix}-(\\d+)$`));
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, "0")}`;
}

export function RequestInputPanel() {
  const [projectName, setProjectName] = useState("");
  const [originalRequest, setOriginalRequest] = useState("");
  const [touched, setTouched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<ApiErrorState | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analysisMeta, setAnalysisMeta] = useState<AnalysisMeta | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState(false);
  const [confirmNewAnalysis, setConfirmNewAnalysis] = useState(false);
  const [speechCancelSignal, setSpeechCancelSignal] = useState(0);
  const [activeHighlightQuote, setActiveHighlightQuote] = useState<
    string | null
  >(null);
  const [currentReviewTab, setCurrentReviewTab] = useState<string>("overview");
  const hydratedRef = useRef(false);
  const originalRequestRef = useRef(originalRequest);

  useEffect(() => {
    originalRequestRef.current = originalRequest;
  }, [originalRequest]);

  const voice = useSpeechRecognition({
    maxLength: MAX_REQUEST_LENGTH,
    getCurrentText: () => originalRequestRef.current,
    onCommitText: (nextText) => {
      originalRequestRef.current = nextText;
      setOriginalRequest(nextText);
      setTouched(true);
    },
  });

  // Restore saved workspace from localStorage on mount
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const saved = loadWorkspaceFromStorage();
      if (saved) {
        setProjectName(saved.projectName);
        setOriginalRequest(saved.originalRequest);
        setAnalysis(saved.analysis);
        setIsDemoMode(saved.isDemoMode);
        if (saved.originalRequest) {
          setTouched(true);
        }
        setRestoredNotice(true);
      }
      hydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced persistence to localStorage whenever workspace changes
  useEffect(() => {
    if (!hydratedRef.current) return;

    const timer = setTimeout(() => {
      if (!projectName.trim() && !originalRequest.trim() && !analysis) {
        return;
      }
      saveWorkspaceToStorage({
        projectName,
        originalRequest,
        analysis,
        isDemoMode,
        savedAt: new Date().toISOString(),
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [projectName, originalRequest, analysis, isDemoMode]);

  const trimmedLength = originalRequest.trim().length;
  const rawLength = originalRequest.length;
  const isTooShort = trimmedLength < MIN_REQUEST_LENGTH;
  const isTooLong = rawLength > MAX_REQUEST_LENGTH;
  const isInputValid = !isTooShort && !isTooLong;

  const validationMessage = !touched
    ? null
    : isTooShort
    ? `Enter at least ${MIN_REQUEST_LENGTH} characters (${
        MIN_REQUEST_LENGTH - trimmedLength
      } more needed).`
    : isTooLong
    ? `Request exceeds the ${MAX_REQUEST_LENGTH.toLocaleString()} character limit.`
    : null;

  function handleSelectSample(sample: SampleRequestOption) {
    setProjectName(sample.projectName);
    setOriginalRequest(sample.request);
    setTouched(true);
    setApiError(null);
    setIsDemoMode(false);
    setRestoredNotice(false);
  }

  function handleViewDemo() {
    const demo = getDemoAnalysisResult();
    setProjectName(DEMO_PROJECT_NAME);
    setOriginalRequest(DEMO_ORIGINAL_REQUEST);
    setTouched(true);
    setApiError(null);
    setAnalysisMeta(null);
    setAnalysis(demo);
    setIsDemoMode(true);
    setRestoredNotice(false);
  }

  function handleConfirmNewAnalysis() {
    voice.cancelListening();
    setSpeechCancelSignal((n) => n + 1);
    clearWorkspaceFromStorage();
    setProjectName("");
    setOriginalRequest("");
    setTouched(false);
    setApiError(null);
    setAnalysis(null);
    setAnalysisMeta(null);
    setIsDemoMode(false);
    setRestoredNotice(false);
    setConfirmNewAnalysis(false);
    setCurrentReviewTab("overview");
  }

  async function runAnalysis() {
    voice.cancelListening();
    setSpeechCancelSignal((n) => n + 1);
    setTouched(true);
    if (!isInputValid || isLoading) return;

    setIsLoading(true);
    setApiError(null);
    setAnalysis(null);
    setAnalysisMeta(null);
    setIsDemoMode(false);
    setRestoredNotice(false);
    setCurrentReviewTab("overview");

    try {
      const response = await fetch("/api/analyse", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          projectName: projectName.trim() || "Untitled Project",
          originalRequest,
        }),
      });

      const json = (await response.json()) as
        | { ok: true; meta: AnalysisMeta; data: AnalysisResult }
        | { ok: false; error: ApiErrorState };

      if (!response.ok || !json.ok) {
        const err = !json.ok
          ? json.error
          : {
              code: "REQUEST_FAILED",
              message: "Analysis request failed.",
              retryable: true,
            };
        setApiError(err);
        return;
      }

      setAnalysisMeta(json.meta);
      setAnalysis(json.data);
    } catch {
      setApiError({
        code: "NETWORK_ERROR",
        message: "Network error while contacting /api/analyse. Please retry.",
        retryable: true,
      });
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runAnalysis();
  }

  function handleProjectNameChange(nextName: string) {
    setProjectName(nextName);
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            project: {
              ...prev.project,
              name: nextName.trim() || "Untitled Project",
              updatedAt: new Date().toISOString(),
            },
          }
        : prev
    );
  }

  function handleEditRequirement(
    id: string,
    patch: { description?: string; sourceQuote?: string }
  ) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        requirements: prev.requirements.map((req) => {
          if (req.id !== id) return req;
          const nextQuote = patch.sourceQuote ?? req.sourceQuote;
          const verified =
            req.classification === "MISSING"
              ? false
              : verifySourceQuote(nextQuote, prev.project.originalRequest);
          return {
            ...req,
            description: patch.description ?? req.description,
            sourceQuote: nextQuote,
            evidenceVerified: verified,
            status: "Edited",
            edited: true,
          };
        }),
      };
    });
  }

  function handleChangeRequirementClassification(
    id: string,
    classification: RequirementClassification
  ) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        requirements: prev.requirements.map((req) => {
          if (req.id !== id) return req;
          const verified =
            classification === "MISSING"
              ? false
              : verifySourceQuote(req.sourceQuote, prev.project.originalRequest);
          return {
            ...req,
            classification,
            evidenceVerified: verified,
            status: "Edited",
            edited: true,
          };
        }),
      };
    });
  }

  function handleAddRequirement(input: {
    description: string;
    sourceQuote: string;
    category: RequirementCategory;
    classification: RequirementClassification;
  }) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const id = nextSequentialId(
        "REQ",
        prev.requirements.map((r) => r.id)
      );
      const verified =
        input.classification === "MISSING"
          ? false
          : verifySourceQuote(input.sourceQuote, prev.project.originalRequest);
      return {
        ...prev,
        requirements: [
          ...prev.requirements,
          {
            id,
            projectId: prev.project.id,
            description: input.description,
            sourceQuote: input.sourceQuote,
            classification: input.classification,
            category: input.category,
            explanation: "Added manually by user.",
            confidence: "High",
            status: "Approved",
            evidenceVerified: verified,
            origin: "user",
          },
        ],
      };
    });
  }

  function handleRemoveRequirement(id: string) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        requirements: prev.requirements.filter((req) => req.id !== id),
      };
    });
  }

  function handleToggleDecisionResolved(decisionId: string) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        missingDecisions: prev.missingDecisions.map((dec) =>
          dec.id === decisionId ? { ...dec, resolved: !dec.resolved } : dec
        ),
      };
    });
  }

  function handleEditQuestion(
    id: string,
    patch: { question?: string; reason?: string }
  ) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        clarificationQuestions: prev.clarificationQuestions.map((q) =>
          q.id === id
            ? {
                ...q,
                question: patch.question ?? q.question,
                reason: patch.reason ?? q.reason,
                edited: true,
              }
            : q
        ),
      };
    });
  }

  function handleChangeQuestionPriority(id: string, priority: PriorityLevel) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const updated = prev.clarificationQuestions.map((q) =>
        q.id === id ? { ...q, priority, edited: true } : q
      );
      updated.sort(
        (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      );
      return {
        ...prev,
        clarificationQuestions: updated,
      };
    });
  }

  function handleAddQuestion(input: {
    question: string;
    reason: string;
    priority: PriorityLevel;
  }) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const id = nextSequentialId(
        "Q",
        prev.clarificationQuestions.map((q) => q.id)
      );
      const updated = [
        ...prev.clarificationQuestions,
        {
          id,
          projectId: prev.project.id,
          question: input.question,
          reason: input.reason,
          relatedRequirementId: null,
          priority: input.priority,
          origin: "user" as const,
        },
      ].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
      return {
        ...prev,
        clarificationQuestions: updated,
      };
    });
  }

  function handleRemoveQuestion(id: string) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        clarificationQuestions: prev.clarificationQuestions.filter(
          (q) => q.id !== id
        ),
      };
    });
  }

  function handleToggleDeliverableCompleted(deliverableId: string) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        deliverables: prev.deliverables.map((del) =>
          del.id === deliverableId
            ? { ...del, completed: !del.completed }
            : del
        ),
      };
    });
  }

  function handleEditDeliverable(id: string, description: string) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        deliverables: prev.deliverables.map((del) =>
          del.id === id ? { ...del, description, edited: true } : del
        ),
      };
    });
  }

  function handleAddDeliverable(input: {
    description: string;
    sourceType: DeliverableSourceType;
  }) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const id = nextSequentialId(
        "DEL",
        prev.deliverables.map((d) => d.id)
      );
      return {
        ...prev,
        deliverables: [
          ...prev.deliverables,
          {
            id,
            projectId: prev.project.id,
            description: input.description,
            sourceType: input.sourceType,
            completed: false,
            origin: "user",
          },
        ],
      };
    });
  }

  function handleRemoveDeliverable(id: string) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        deliverables: prev.deliverables.filter((del) => del.id !== id),
      };
    });
  }

  function handleUpdateBrief(patch: Partial<ProjectBrief>) {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        brief: {
          ...prev.brief,
          ...patch,
        },
      };
    });
  }

  const workflowStepIndex = isLoading
    ? 1
    : analysis
    ? currentReviewTab === "brief"
      ? 3
      : 2
    : 0;
  const WORKFLOW_STEPS = ["Input", "Analyse", "Review", "Brief"] as const;

  const charRatio = rawLength / MAX_REQUEST_LENGTH;
  const charCounterClass = isTooLong
    ? "text-[var(--missing-text)] font-semibold"
    : charRatio >= 0.9
    ? "text-[var(--unclear-text)] font-semibold"
    : "text-[var(--text-muted)]";

  return (
    <>
      <header className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ink)] shadow-sm"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect
                  x="3.5"
                  y="5"
                  width="7"
                  height="14"
                  rx="2"
                  stroke="#5B5BF0"
                  strokeWidth="2"
                />
                <rect
                  x="13.5"
                  y="5"
                  width="7"
                  height="14"
                  rx="2"
                  stroke="#2AA7F5"
                  strokeWidth="2"
                />
                <path
                  d="M7 12h10"
                  stroke="#12A150"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-[15px] font-bold tracking-tight text-[var(--ink)]">
                SpecTwin
              </h1>
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                AI proposes. Evidence verifies. Humans approve.
              </p>
            </div>
          </div>

          <nav
            aria-label="Workflow progress"
            className="hidden items-center gap-1.5 md:flex"
          >
            {WORKFLOW_STEPS.map((label, idx) => {
              const isCurrent = idx === workflowStepIndex;
              const isComplete = idx < workflowStepIndex;
              return (
                <div key={label} className="flex items-center gap-1.5">
                  <span
                    aria-current={isCurrent ? "step" : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors duration-150 ${
                      isCurrent
                        ? "border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-hover)]"
                        : isComplete
                        ? "border-[var(--confirmed-border)] bg-[var(--confirmed-tint)] text-[var(--confirmed-text)]"
                        : "border-[var(--border-default)] bg-[var(--bg-page)] text-[var(--text-muted)]"
                    }`}
                  >
                    <span className="font-mono text-[10px]">
                      {isComplete ? "✓" : idx + 1}
                    </span>
                    {label}
                  </span>
                  {idx < WORKFLOW_STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="text-xs text-[var(--border-strong)]"
                    >
                      ›
                    </span>
                  )}
                </div>
              );
            })}
          </nav>

          <span className="rounded-full border border-[var(--border-default)] bg-[var(--bg-soft)] px-3 py-1 font-mono text-[11px] font-medium text-[var(--text-secondary)]">
            CodeUnited India 2026 · Round 2
          </span>
        </div>
      </header>

      <main className={!analysis ? "hero-glow flex-1" : "flex-1"}>
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
          <div className="space-y-6">
            {restoredNotice && (
              <div
                role="status"
                className="animate-spectwin-in flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-4 py-2.5 text-xs font-medium text-[var(--accent-hover)]"
              >
                <span>Restored your previous session from this browser.</span>
                <button
                  type="button"
                  onClick={() => setRestoredNotice(false)}
                  className="underline underline-offset-2 hover:opacity-80"
                >
                  Dismiss
                </button>
              </div>
            )}

            {isDemoMode && (
              <div
                role="note"
                className="animate-spectwin-in flex flex-col gap-2 rounded-2xl border border-[var(--unclear-border)] bg-[var(--unclear-tint)] px-4 py-3 text-sm text-[var(--unclear-text)] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <span className="rounded-full bg-amber-200/70 px-2.5 py-0.5 font-mono text-[11px]">
                    DEMO
                  </span>
                  <span>Demo data. Not generated by live AI.</span>
                </div>
                <span className="text-xs">
                  Click &ldquo;Analyse Request&rdquo; to run this through the
                  live AI pipeline.
                </span>
              </div>
            )}

            {/* Hero heading + trust strip when starting */}
            {!analysis && (
              <div className="mx-auto max-w-3xl space-y-4 text-center">
                <h2 className="text-[30px] font-bold leading-[1.12] tracking-[-0.03em] text-[var(--ink)] sm:text-[44px]">
                  Turn vague client requests into clear, testable briefs
                </h2>
                <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                  Paste or dictate an unstructured project request. SpecTwin
                  extracts verified requirements, flags gaps and conflicts, and
                  builds an editable brief you can copy in one click.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-1 text-xs font-medium text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--confirmed)]" />
                    Every requirement is backed by a quote
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                    Spots gaps and conflicts
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--sky)]" />
                    Ready-to-send client questions
                  </span>
                </div>
              </div>
            )}

            <div
              className={
                analysis
                  ? "grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
                  : "mx-auto max-w-3xl space-y-6"
              }
            >
              {/* Input / Original Request Column */}
              <div
                className={
                  analysis ? "lg:col-span-4 lg:sticky lg:top-6 space-y-4" : ""
                }
              >
                <form
                  onSubmit={handleSubmit}
                  className="rounded-[var(--radius-card-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6"
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[var(--ink)]">
                        Project Request Input
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        Paste a project request or load the sample
                      </p>
                    </div>
                    {(analysis || originalRequest.trim().length > 0) &&
                      (confirmNewAnalysis ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={handleConfirmNewAnalysis}
                          >
                            Confirm Reset
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmNewAnalysis(false)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmNewAnalysis(true)}
                          disabled={isLoading}
                        >
                          New analysis
                        </Button>
                      ))}
                  </div>

                  {/* Try a sample — 4 friendly cards */}
                  <div className="mb-4 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Try a sample
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {SAMPLE_REQUESTS.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          disabled={isLoading}
                          onClick={() => handleSelectSample(sample)}
                          className="group rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5 text-left transition-all duration-150 hover:border-[var(--accent-border)] hover:bg-[var(--accent-tint)]/60 disabled:opacity-50"
                        >
                          <div className="text-xs font-semibold text-[var(--ink)] group-hover:text-[var(--accent-hover)]">
                            {sample.label}
                          </div>
                          <div className="mt-0.5 line-clamp-1 text-[11px] text-[var(--text-muted)]">
                            {sample.summary}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="project-name"
                        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                      >
                        Project Name
                      </label>
                      <input
                        id="project-name"
                        name="projectName"
                        type="text"
                        value={projectName}
                        onChange={(e) =>
                          handleProjectNameChange(e.target.value)
                        }
                        maxLength={MAX_PROJECT_NAME_LENGTH}
                        placeholder="e.g., E-Commerce Storefront"
                        className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          htmlFor="original-request"
                          className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          Original Client Request
                        </label>
                        <span
                          className={`font-mono text-xs tabular-nums ${charCounterClass}`}
                        >
                          {rawLength.toLocaleString()} /{" "}
                          {MAX_REQUEST_LENGTH.toLocaleString()}
                        </span>
                      </div>
                      <textarea
                        id="original-request"
                        name="originalRequest"
                        rows={analysis ? 6 : 6}
                        value={originalRequest}
                        onChange={(e) => {
                          setOriginalRequest(e.target.value);
                          if (!touched) setTouched(true);
                        }}
                        onBlur={() => setTouched(true)}
                        placeholder="Paste the raw client email, brief, or project request here (20–5,000 characters)..."
                        className="w-full resize-y rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-3 text-sm leading-relaxed text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
                      />

                      {/* Evidence Highlight View — always visible on desktop, collapsible on mobile */}
                      {analysis && (
                        <div className="mt-3 space-y-1.5">
                          <div className="hidden items-center justify-between text-[11px] text-[var(--text-muted)] lg:flex">
                            <span className="font-semibold text-[var(--text-secondary)]">
                              Evidence Highlight View
                            </span>
                            {activeHighlightQuote ? (
                              <span className="font-mono text-[var(--accent-hover)]">
                                Highlighting quote
                              </span>
                            ) : (
                              <span>Hover a requirement</span>
                            )}
                          </div>
                          <div className="hidden lg:block">
                            <EvidenceTextHighlighter
                              text={analysis.project.originalRequest}
                              highlightQuote={activeHighlightQuote}
                            />
                          </div>
                          <details className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-2.5 lg:hidden">
                            <summary className="cursor-pointer select-none text-xs font-semibold text-[var(--ink)]">
                              Original request &amp; evidence highlight
                            </summary>
                            <div className="mt-2">
                              <EvidenceTextHighlighter
                                text={analysis.project.originalRequest}
                                highlightQuote={activeHighlightQuote}
                              />
                            </div>
                          </details>
                        </div>
                      )}

                      {/* Voice controls */}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={voice.toggleListening}
                          disabled={!voice.isSupported || isLoading}
                          title={
                            voice.isSupported
                              ? voice.status === "listening"
                                ? "Stop voice dictation"
                                : "Dictate client request"
                              : "Voice input works in Chrome and Edge."
                          }
                          aria-pressed={voice.status === "listening"}
                          aria-label={
                            voice.status === "listening"
                              ? "Stop dictation"
                              : "Dictate request"
                          }
                          className={`inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                            voice.status === "listening"
                              ? "border-[var(--missing-border)] bg-[var(--missing-tint)] text-[var(--missing-text)]"
                              : "border-[var(--border-default)] bg-[var(--bg-soft)] text-[var(--ink)] hover:border-[var(--accent-border)]"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-2 w-2 rounded-full ${
                              voice.status === "listening"
                                ? "animate-pulse bg-[var(--missing)]"
                                : voice.isSupported
                                ? "bg-[var(--accent)]"
                                : "bg-[var(--text-muted)]"
                            }`}
                          />
                          {voice.status === "listening"
                            ? "Stop dictation"
                            : "Dictate request"}
                        </button>

                        {voice.isSupported && (
                          <select
                            aria-label="Dictation language"
                            value={voice.language}
                            onChange={(e) =>
                              voice.setLanguage(
                                e.target.value as VoiceLanguageCode
                              )
                            }
                            disabled={voice.status === "listening" || isLoading}
                            className="min-h-[40px] sm:min-h-[36px] rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] disabled:opacity-50"
                          >
                            {VOICE_LANGUAGE_OPTIONS.map((opt) => (
                              <option key={opt.code} value={opt.code}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}

                        {voice.isSupported && voice.language === "hi-IN" && (
                          <span className="text-[11px] font-medium text-[var(--unclear-text)]">
                            Hindi dictation may produce quotes that cannot be
                            verified against the original text.
                          </span>
                        )}
                      </div>

                      {voice.interimPreview && (
                        <div
                          data-testid="voice-interim-preview"
                          className="mt-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 py-2 text-xs italic text-[var(--ink)]"
                        >
                          {voice.interimPreview}
                        </div>
                      )}

                      <div
                        aria-live="polite"
                        className="mt-1.5 min-h-4 text-xs"
                      >
                        {voice.statusMessage && (
                          <p
                            className={
                              voice.hasError
                                ? "font-medium text-[var(--missing-text)]"
                                : voice.status === "listening"
                                ? "font-medium text-[var(--accent-hover)]"
                                : "text-[var(--text-muted)]"
                            }
                          >
                            {voice.statusMessage}
                          </p>
                        )}
                      </div>

                      {voice.isSupported && (
                        <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                          Chrome and Edge speech recognition may send audio to
                          the browser vendor&apos;s service. SpecTwin does not
                          store or receive audio.
                        </p>
                      )}

                      <div className="mt-1.5 flex min-h-5 items-center justify-between text-xs">
                        {validationMessage ? (
                          <p
                            className="font-medium text-[var(--unclear-text)]"
                            role="alert"
                          >
                            {validationMessage}
                          </p>
                        ) : (
                          <p className="text-[var(--text-muted)]">
                            Minimum {MIN_REQUEST_LENGTH} characters. Original
                            wording is preserved for evidence verification.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                    <button
                      type="button"
                      onClick={handleViewDemo}
                      disabled={isLoading}
                      className="text-xs font-medium text-[var(--text-muted)] underline-offset-4 hover:text-[var(--ink)] hover:underline disabled:opacity-50"
                    >
                      View Demo Analysis — Not Live AI
                    </button>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      disabled={!isInputValid || isLoading}
                      className="rounded-full"
                    >
                      {isLoading ? "Analysing..." : "Analyse Request"}
                    </Button>
                  </div>

                  <p className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
                    The original request is sent to the AI provider for
                    analysis. Your workspace and edits are stored locally in
                    this browser.
                  </p>
                </form>
              </div>

              {/* Results Column */}
              <div
                className={analysis ? "space-y-6 lg:col-span-8" : "space-y-6"}
              >
                {isLoading && <AnalysisLoadingSteps />}

                {apiError && (
                  <div
                    role="alert"
                    className="rounded-[var(--radius-card-lg)] border border-[var(--missing-border)] bg-[var(--missing-tint)] p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--missing-text)]">
                            {apiError.code}
                          </span>
                          <h3 className="text-sm font-semibold text-[var(--missing-text)]">
                            Analysis could not be completed
                          </h3>
                        </div>
                        <p className="text-sm text-[var(--missing-text)]">
                          {apiError.message}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {apiError.retryable && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => void runAnalysis()}
                            disabled={isLoading || !isInputValid}
                          >
                            Retry
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleViewDemo}
                        >
                          View Demo Analysis
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {analysis && (
                  <ReviewPanels
                    analysis={analysis}
                    meta={analysisMeta}
                    isDemoMode={isDemoMode}
                    speechCancelSignal={speechCancelSignal}
                    activeHighlightQuote={activeHighlightQuote}
                    onHighlightQuote={setActiveHighlightQuote}
                    onActiveTabChange={setCurrentReviewTab}
                    onEditRequirement={handleEditRequirement}
                    onChangeRequirementClassification={
                      handleChangeRequirementClassification
                    }
                    onAddRequirement={handleAddRequirement}
                    onRemoveRequirement={handleRemoveRequirement}
                    onToggleDecisionResolved={handleToggleDecisionResolved}
                    onEditQuestion={handleEditQuestion}
                    onChangeQuestionPriority={handleChangeQuestionPriority}
                    onAddQuestion={handleAddQuestion}
                    onRemoveQuestion={handleRemoveQuestion}
                    onToggleDeliverableCompleted={
                      handleToggleDeliverableCompleted
                    }
                    onEditDeliverable={handleEditDeliverable}
                    onAddDeliverable={handleAddDeliverable}
                    onRemoveDeliverable={handleRemoveDeliverable}
                    onUpdateBrief={handleUpdateBrief}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

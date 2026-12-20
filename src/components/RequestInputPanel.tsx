"use client";

import { useEffect, useRef, useState } from "react";
import { AnalysisLoadingSteps } from "@/components/AnalysisLoadingSteps";
import { ReviewPanels } from "@/components/ReviewPanels";
import {
  DEMO_ORIGINAL_REQUEST,
  DEMO_PROJECT_NAME,
  getDemoAnalysisResult,
} from "@/lib/demo/demoAnalysis";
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

const SAMPLE_PROJECT_NAME = "E-Commerce Storefront";
const SAMPLE_PROJECT_REQUEST = DEMO_ORIGINAL_REQUEST;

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

  function handleLoadSample() {
    setProjectName(SAMPLE_PROJECT_NAME);
    setOriginalRequest(SAMPLE_PROJECT_REQUEST);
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

  // Keep project.name synced in analysis when user edits Project Name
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

  const confirmedCount =
    analysis?.requirements.filter((r) => r.classification === "CONFIRMED")
      .length ?? 0;
  const unclearCount =
    analysis?.requirements.filter((r) => r.classification === "UNCLEAR")
      .length ?? 0;
  const missingCount =
    analysis?.requirements.filter((r) => r.classification === "MISSING")
      .length ?? 0;
  const verifiedCount =
    analysis?.requirements.filter((r) => r.evidenceVerified).length ?? 0;

  return (
    <div className="space-y-5">
      {restoredNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-800/60 bg-blue-950/40 px-4 py-2.5 text-xs text-blue-200"
        >
          <span>Restored your previous session from this browser.</span>
          <button
            type="button"
            onClick={() => setRestoredNotice(false)}
            className="text-blue-300 underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {isDemoMode && (
        <div
          role="note"
          className="flex flex-col gap-2 rounded-xl border border-amber-700/60 bg-amber-950/40 px-4 py-3 text-sm text-amber-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2 font-medium">
            <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-xs text-amber-300">
              DEMO
            </span>
            <span>Demo data. Not generated by live AI.</span>
          </div>
          <span className="text-xs text-amber-300/80">
            Click &ldquo;Analyse Request&rdquo; to run this request through the
            live AI pipeline.
          </span>
        </div>
      )}

      <div
        className={
          analysis
            ? "grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
            : "mx-auto max-w-4xl space-y-6"
        }
      >
        <div className={analysis ? "lg:col-span-5 lg:sticky lg:top-6" : ""}>
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6 shadow-sm"
          >
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  Project Request Input
                </h2>
                <p className="text-sm text-slate-400">
                  Paste a project request or load the sample
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleLoadSample}
                  disabled={isLoading}
                  className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Load Sample Request
                </button>
                {(analysis || originalRequest.trim().length > 0) &&
                  (confirmNewAnalysis ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleConfirmNewAnalysis}
                        className="min-h-[36px] rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmNewAnalysis(false)}
                        className="min-h-[36px] rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmNewAnalysis(true)}
                      disabled={isLoading}
                      className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 disabled:opacity-50"
                    >
                      New analysis
                    </button>
                  ))}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="project-name"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                >
                  Project Name
                </label>
                <input
                  id="project-name"
                  name="projectName"
                  type="text"
                  value={projectName}
                  onChange={(e) => handleProjectNameChange(e.target.value)}
                  maxLength={MAX_PROJECT_NAME_LENGTH}
                  placeholder="e.g., E-Commerce Storefront"
                  className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="original-request"
                    className="block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    Original Client Request
                  </label>
                  <span
                    className={`font-mono text-xs ${
                      isTooLong
                        ? "text-red-400"
                        : rawLength >= MIN_REQUEST_LENGTH
                        ? "text-slate-400"
                        : "text-slate-500"
                    }`}
                  >
                    {rawLength.toLocaleString()} /{" "}
                    {MAX_REQUEST_LENGTH.toLocaleString()}
                  </span>
                </div>
                <textarea
                  id="original-request"
                  name="originalRequest"
                  rows={analysis ? 10 : 7}
                  value={originalRequest}
                  onChange={(e) => {
                    setOriginalRequest(e.target.value);
                    if (!touched) setTouched(true);
                  }}
                  onBlur={() => setTouched(true)}
                  placeholder="Paste the raw client email, brief, or project request here (20–5,000 characters)..."
                  className="w-full resize-y rounded-lg border border-slate-700/80 bg-slate-950/70 px-3.5 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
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
                    className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      voice.status === "listening"
                        ? "border-red-500/70 bg-red-950/60 text-red-200 hover:bg-red-900/60"
                        : "border-slate-700 bg-slate-800/80 text-slate-200 hover:border-slate-600 hover:bg-slate-800"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${
                        voice.status === "listening"
                          ? "animate-pulse bg-red-400"
                          : voice.isSupported
                          ? "bg-blue-400"
                          : "bg-slate-500"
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
                        voice.setLanguage(e.target.value as VoiceLanguageCode)
                      }
                      disabled={voice.status === "listening" || isLoading}
                      className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 disabled:opacity-50"
                    >
                      {VOICE_LANGUAGE_OPTIONS.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}

                  {voice.isSupported && voice.language === "hi-IN" && (
                    <span className="text-[11px] text-amber-300/90">
                      Hindi dictation may produce quotes that cannot be verified
                      against the original text.
                    </span>
                  )}
                </div>

                {voice.interimPreview && (
                  <div
                    data-testid="voice-interim-preview"
                    className="mt-2 rounded-lg border border-blue-800/50 bg-blue-950/30 px-3 py-2 text-xs italic text-blue-200"
                  >
                    {voice.interimPreview}
                  </div>
                )}

                <div aria-live="polite" className="mt-1.5 min-h-4 text-xs">
                  {voice.statusMessage && (
                    <p
                      className={
                        voice.status === "error"
                          ? "text-red-300"
                          : voice.status === "listening"
                          ? "text-blue-300"
                          : "text-slate-400"
                      }
                    >
                      {voice.statusMessage}
                    </p>
                  )}
                </div>

                {voice.isSupported && (
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    Chrome and Edge speech recognition may send audio to the
                    browser vendor&apos;s service. SpecTwin does not store or
                    receive audio.
                  </p>
                )}

                <div className="mt-1.5 flex min-h-5 items-center justify-between text-xs">
                  {validationMessage ? (
                    <p className="text-amber-400" role="alert">
                      {validationMessage}
                    </p>
                  ) : (
                    <p className="text-slate-500">
                      Minimum {MIN_REQUEST_LENGTH} characters. Original wording
                      is preserved for evidence verification.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={handleViewDemo}
                disabled={isLoading}
                className="text-xs font-medium text-slate-400 underline-offset-4 hover:text-slate-200 hover:underline disabled:opacity-50"
              >
                View Demo Analysis — Not Live AI
              </button>

              <button
                type="submit"
                disabled={!isInputValid || isLoading}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
              >
                {isLoading ? "Analysing..." : "Analyse Request"}
              </button>
            </div>

            <p className="mt-4 border-t border-slate-800/70 pt-3 text-[11px] leading-relaxed text-slate-500">
              The original request is sent to the AI provider for analysis. Your
              workspace and edits are stored locally in this browser.
            </p>
          </form>
        </div>

        <div className={analysis ? "space-y-6 lg:col-span-7" : "space-y-6"}>
          {isLoading && <AnalysisLoadingSteps />}

          {apiError && (
            <div
              role="alert"
              className="rounded-xl border border-red-900/60 bg-red-950/30 p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-red-500/20 px-2 py-0.5 font-mono text-xs font-medium text-red-300">
                      {apiError.code}
                    </span>
                    <h3 className="text-sm font-semibold text-red-200">
                      Analysis could not be completed
                    </h3>
                  </div>
                  <p className="text-sm text-red-300/90">{apiError.message}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {apiError.retryable && (
                    <button
                      type="button"
                      onClick={() => void runAnalysis()}
                      disabled={isLoading || !isInputValid}
                      className="min-h-[36px] rounded-lg border border-red-700/70 bg-red-900/40 px-3.5 py-1.5 text-xs font-medium text-red-100 transition-colors hover:bg-red-900/70"
                    >
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleViewDemo}
                    className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
                  >
                    View Demo Analysis
                  </button>
                </div>
              </div>
            </div>
          )}

          {analysis && (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-100">
                      {analysis.project.name}
                    </h3>
                    {analysisMeta ? (
                      <p className="text-xs text-slate-400">
                        Live AI · Model:{" "}
                        <span className="font-mono text-slate-300">
                          {analysisMeta.modelUsed}
                        </span>
                        {analysisMeta.fallbackUsed ? " (fallback)" : ""}
                        {analysisMeta.totalDurationMs !== undefined
                          ? ` · ${(analysisMeta.totalDurationMs / 1000).toFixed(
                              1
                            )}s`
                          : ""}
                      </p>
                    ) : (
                      <p className="text-xs text-amber-300/90">
                        Pre-computed demo output (not live AI)
                      </p>
                    )}
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-slate-300">
                  {analysis.brief.overview}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-emerald-800/50 bg-emerald-950/30 p-3">
                    <div className="text-xs text-emerald-300/80">Confirmed</div>
                    <div className="mt-0.5 font-mono text-lg font-semibold text-emerald-300">
                      {confirmedCount}
                    </div>
                  </div>
                  <div className="rounded-lg border border-amber-800/50 bg-amber-950/30 p-3">
                    <div className="text-xs text-amber-300/80">Unclear</div>
                    <div className="mt-0.5 font-mono text-lg font-semibold text-amber-300">
                      {unclearCount}
                    </div>
                  </div>
                  <div className="rounded-lg border border-red-800/50 bg-red-950/30 p-3">
                    <div className="text-xs text-red-300/80">Missing</div>
                    <div className="mt-0.5 font-mono text-lg font-semibold text-red-300">
                      {missingCount}
                    </div>
                  </div>
                  <div className="rounded-lg border border-blue-800/50 bg-blue-950/30 p-3">
                    <div className="text-xs text-blue-300/80">
                      Verified Quotes
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-semibold text-blue-300">
                      {verifiedCount}/{analysis.requirements.length}
                    </div>
                  </div>
                </div>
              </section>

              <ReviewPanels
                analysis={analysis}
                speechCancelSignal={speechCancelSignal}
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
                onToggleDeliverableCompleted={handleToggleDeliverableCompleted}
                onEditDeliverable={handleEditDeliverable}
                onAddDeliverable={handleAddDeliverable}
                onRemoveDeliverable={handleRemoveDeliverable}
                onUpdateBrief={handleUpdateBrief}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

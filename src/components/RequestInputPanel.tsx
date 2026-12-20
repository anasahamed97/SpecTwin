"use client";

import { useState } from "react";
import { AnalysisLoadingSteps } from "@/components/AnalysisLoadingSteps";
import { ReviewPanels } from "@/components/ReviewPanels";
import {
  DEMO_ORIGINAL_REQUEST,
  DEMO_PROJECT_NAME,
  getDemoAnalysisResult,
} from "@/lib/demo/demoAnalysis";
import {
  AnalysisResult,
  MAX_PROJECT_NAME_LENGTH,
  MAX_REQUEST_LENGTH,
  MIN_REQUEST_LENGTH,
} from "@/lib/schemas/analysis";

const SAMPLE_PROJECT_NAME = "E-Commerce Storefront";
const SAMPLE_PROJECT_REQUEST = DEMO_ORIGINAL_REQUEST;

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
  }

  async function runAnalysis() {
    setTouched(true);
    if (!isInputValid || isLoading) return;

    setIsLoading(true);
    setApiError(null);
    setAnalysis(null);
    setAnalysisMeta(null);
    setIsDemoMode(false);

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
    <div className="space-y-6">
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
            className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm"
          >
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  Project Request Input
                </h2>
                <p className="text-sm text-slate-400">
                  Original client wording remains visible for evidence checks.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={isLoading}
                className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Load Sample Request
              </button>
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
                  onChange={(e) => setProjectName(e.target.value)}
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
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
              >
                {isLoading ? "Analysing..." : "Analyse Request"}
              </button>
            </div>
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
                <div className="flex shrink-0 items-center gap-2">
                  {apiError.retryable && (
                    <button
                      type="button"
                      onClick={() => void runAnalysis()}
                      disabled={isLoading || !isInputValid}
                      className="rounded-lg border border-red-700/70 bg-red-900/40 px-3.5 py-1.5 text-xs font-medium text-red-100 transition-colors hover:bg-red-900/70"
                    >
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleViewDemo}
                    className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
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
                        {analysisMeta.retriedValidation
                          ? " · schema retried"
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
                onToggleDecisionResolved={handleToggleDecisionResolved}
                onToggleDeliverableCompleted={handleToggleDeliverableCompleted}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

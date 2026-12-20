"use client";

import { useState } from "react";
import { RequirementsList } from "@/components/RequirementsList";
import { AnalysisResult, PriorityLevel } from "@/lib/schemas/analysis";

type ReviewTab =
  | "requirements"
  | "ambiguities"
  | "contradictions"
  | "missingDecisions"
  | "questions"
  | "deliverables";

const PRIORITY_BADGE_STYLES: Record<PriorityLevel, string> = {
  High: "border-red-700/60 bg-red-950/50 text-red-300",
  Medium: "border-amber-700/60 bg-amber-950/50 text-amber-300",
  Low: "border-slate-700 bg-slate-800 text-slate-300",
};

interface ReviewPanelsProps {
  analysis: AnalysisResult;
  onToggleDecisionResolved: (decisionId: string) => void;
  onToggleDeliverableCompleted: (deliverableId: string) => void;
}

export function ReviewPanels({
  analysis,
  onToggleDecisionResolved,
  onToggleDeliverableCompleted,
}: ReviewPanelsProps) {
  const [activeTab, setActiveTab] = useState<ReviewTab>("requirements");

  const tabs: Array<{ id: ReviewTab; label: string; count: number }> = [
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
  ];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Analysis review sections"
        className="flex flex-wrap gap-2 border-b border-slate-800 pb-3"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? "border-blue-500/60 bg-blue-600/20 text-blue-200"
                  : "border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] ${
                  isActive
                    ? "bg-blue-500/25 text-blue-100"
                    : "bg-slate-800 text-slate-300"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === "requirements" && (
        <RequirementsList requirements={analysis.requirements} />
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
              Unspecified decisions required before implementation. Toggle
              resolved as you confirm them.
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
                    className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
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
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Client Clarification Questions
            </h3>
            <p className="text-xs text-slate-400">
              Prioritised questions sorted High, then Medium, then Low.
            </p>
          </div>

          {analysis.clarificationQuestions.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
              No clarification questions generated.
            </div>
          ) : (
            <div className="space-y-3">
              {analysis.clarificationQuestions.map((q) => (
                <article
                  key={q.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-4"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-blue-300">
                        {q.id}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          PRIORITY_BADGE_STYLES[q.priority]
                        }`}
                      >
                        {q.priority} Priority
                      </span>
                    </div>
                    {q.relatedRequirementId && (
                      <span className="font-mono text-xs text-slate-400">
                        Related: {q.relatedRequirementId}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-100">
                    {q.question}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-400">
                    Reason: {q.reason}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "deliverables" && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Deliverables Checklist
            </h3>
            <p className="text-xs text-slate-400">
              Distinguishes Explicit client requests from Suggested deliverables
              (not client-approved).
            </p>
          </div>

          {analysis.deliverables.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
              No deliverables extracted.
            </div>
          ) : (
            <div className="space-y-2.5">
              {analysis.deliverables.map((del) => (
                <label
                  key={del.id}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition-colors hover:border-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={del.completed}
                    onChange={() => onToggleDeliverableCompleted(del.id)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 text-blue-500 focus:ring-blue-500"
                  />
                  <div className="flex-1 space-y-1">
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
                    </div>
                    <p
                      className={`text-sm ${
                        del.completed
                          ? "text-slate-400 line-through"
                          : "text-slate-100"
                      }`}
                    >
                      {del.description}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

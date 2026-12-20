"use client";

import { useMemo, useState } from "react";
import { Badge, Button } from "@/components/ui/primitives";
import {
  buildClientQuestionsEmail,
  buildPlainEnglishSummary,
  getTopQuestions,
} from "@/lib/brief/overviewBuilders";
import { AnalysisResult, PriorityLevel } from "@/lib/schemas/analysis";

type JumpTab =
  | "requirements"
  | "ambiguities"
  | "contradictions"
  | "missingDecisions"
  | "questions"
  | "deliverables"
  | "brief";

interface OverviewMeta {
  modelUsed: string;
  fallbackUsed: boolean;
  totalDurationMs?: number;
}

interface OverviewPanelProps {
  analysis: AnalysisResult;
  meta: OverviewMeta | null;
  isDemoMode: boolean;
  speechSupported: boolean;
  isSpeakingOverview: boolean;
  onListenOverview: () => void;
  onJumpToTab: (tab: JumpTab) => void;
}

const PRIORITY_TONE: Record<PriorityLevel, "missing" | "unclear" | "neutral"> = {
  High: "missing",
  Medium: "unclear",
  Low: "neutral",
};

function copyFallback(text: string): boolean {
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function OverviewPanel({
  analysis,
  meta,
  isDemoMode,
  speechSupported,
  isSpeakingOverview,
  onListenOverview,
  onJumpToTab,
}: OverviewPanelProps) {
  const [emailToast, setEmailToast] = useState<string | null>(null);

  const summarySentence = useMemo(
    () => buildPlainEnglishSummary(analysis),
    [analysis]
  );
  const topQuestions = useMemo(
    () => getTopQuestions(analysis.clarificationQuestions, 3),
    [analysis.clarificationQuestions]
  );

  const confirmedCount = analysis.requirements.filter(
    (r) => r.classification === "CONFIRMED"
  ).length;
  const unclearCount = analysis.requirements.filter(
    (r) => r.classification === "UNCLEAR"
  ).length;
  const openDecisions = analysis.missingDecisions.filter(
    (d) => !d.resolved
  ).length;
  const contradictionsCount = analysis.contradictions.length;
  const questionsCount = analysis.clarificationQuestions.length;

  const nonMissingCount = analysis.requirements.filter(
    (r) => r.classification !== "MISSING"
  ).length;
  const verifiedNonMissing = analysis.requirements.filter(
    (r) => r.classification !== "MISSING" && r.evidenceVerified
  ).length;

  async function handleCopyQuestionsEmail() {
    const emailText = buildClientQuestionsEmail(analysis);
    let copied = false;
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      try {
        await navigator.clipboard.writeText(emailText);
        copied = true;
      } catch {
        copied = copyFallback(emailText);
      }
    } else {
      copied = copyFallback(emailText);
    }

    setEmailToast(
      copied
        ? "Client questions email copied to clipboard."
        : "Clipboard access blocked. Open the Client Questions tab to copy manually."
    );
    setTimeout(() => setEmailToast(null), 3500);
  }

  const statCards: Array<{
    label: string;
    helper: string;
    value: number;
    tab: JumpTab;
    toneClass: string;
    linkLabel: string;
  }> = [
    {
      label: "Clear (Confirmed)",
      helper: "Explicitly stated with clear scope.",
      value: confirmedCount,
      tab: "requirements",
      toneClass: "text-[var(--confirmed-text)] bg-[var(--confirmed-tint)] border-[var(--confirmed-border)]",
      linkLabel: "View requirements",
    },
    {
      label: "Needs clarification (Unclear)",
      helper: "Mentioned, but missing measurable detail.",
      value: unclearCount,
      tab: "requirements",
      toneClass: "text-[var(--unclear-text)] bg-[var(--unclear-tint)] border-[var(--unclear-border)]",
      linkLabel: "Review unclear items",
    },
    {
      label: "Missing decisions",
      helper: "Key choices left open by the client.",
      value: openDecisions,
      tab: "missingDecisions",
      toneClass: "text-[var(--missing-text)] bg-[var(--missing-tint)] border-[var(--missing-border)]",
      linkLabel: "Open decisions",
    },
    {
      label: "Contradictions",
      helper: "Potential conflicts for human review.",
      value: contradictionsCount,
      tab: "contradictions",
      toneClass:
        contradictionsCount > 0
          ? "text-[var(--unclear-text)] bg-[var(--unclear-tint)] border-[var(--unclear-border)]"
          : "text-[var(--text-secondary)] bg-[var(--bg-soft)] border-[var(--border-default)]",
      linkLabel: "Check conflicts",
    },
    {
      label: "Questions to ask",
      helper: "Prioritised follow-ups for the client.",
      value: questionsCount,
      tab: "questions",
      toneClass: "text-[var(--sky-text)] bg-[var(--sky-tint)] border-[var(--sky-border)]",
      linkLabel: "Open questions",
    },
  ];

  return (
    <section className="animate-spectwin-in space-y-5">
      {/* Plain-English summary + Listen hero card */}
      <div
        className="rounded-[var(--radius-card-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="summary-evidence-verified"
                className="inline-flex items-center rounded-full border border-[var(--confirmed-border)] bg-[var(--confirmed-tint)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--confirmed-text)] tabular-nums"
              >
                Evidence verified {verifiedNonMissing}/{nonMissingCount}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                Every verified quote matched verbatim text from your request.
              </span>
            </div>

            <p
              data-testid="overview-summary-sentence"
              className="max-w-2xl text-base font-medium leading-relaxed text-[var(--ink)] sm:text-[17px]"
            >
              {summarySentence}
            </p>

            <p className="text-xs text-[var(--text-muted)]">
              {meta ? (
                <>
                  Live AI ·{" "}
                  <span className="font-mono text-[var(--text-secondary)]">
                    {meta.modelUsed}
                  </span>
                  {meta.fallbackUsed ? " (fallback)" : ""}
                  {meta.totalDurationMs !== undefined
                    ? ` · ${(meta.totalDurationMs / 1000).toFixed(1)}s`
                    : ""}
                </>
              ) : isDemoMode ? (
                "Demo data. Not generated by live AI."
              ) : (
                "Loaded from your local browser session."
              )}
            </p>
          </div>

          {speechSupported && (
            <Button
              type="button"
              variant={isSpeakingOverview ? "accent" : "primary"}
              size="md"
              onClick={onListenOverview}
              className="shrink-0 rounded-full px-5"
            >
              <svg
                viewBox="0 0 20 20"
                className="h-4 w-4"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 8h2.5L10 4.5v11L6.5 12H4V8Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M13 7.2a4 4 0 0 1 0 5.6M15.4 5a7 7 0 0 1 0 10"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
              {isSpeakingOverview ? "Listening…" : "Listen"}
            </Button>
          )}
        </div>
      </div>

      {/* Bento stat cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {statCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onJumpToTab(card.tab)}
            className="group flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-left transition-all duration-150 hover:border-[var(--accent-border)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  {card.label}
                </span>
              </div>
              <div
                className={`mt-2.5 inline-flex min-w-[2.5rem] items-center justify-center rounded-xl border px-2.5 py-1 font-mono text-xl font-bold tabular-nums ${card.toneClass}`}
              >
                {card.value}
              </div>
              <p className="mt-2 text-xs leading-snug text-[var(--text-muted)]">
                {card.helper}
              </p>
            </div>
            <span className="mt-3 text-[11px] font-semibold text-[var(--accent)] group-hover:underline">
              {card.linkLabel} →
            </span>
          </button>
        ))}
      </div>

      {/* Bento bottom row: Next steps + Top questions */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div
          className="rounded-[var(--radius-card-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 xl:col-span-5"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <h3 className="text-sm font-semibold text-[var(--ink)]">
            Next steps
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            A quick path from raw request to approved brief.
          </p>

          <ol className="mt-4 space-y-2.5">
            <li className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-3">
              <div className="flex items-center gap-2.5 text-xs font-medium text-[var(--ink)]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-tint)] font-mono text-[11px] font-semibold text-[var(--accent-hover)]">
                  1
                </span>
                Send the high-priority questions
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onJumpToTab("questions")}
              >
                Open
              </Button>
            </li>
            <li className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-3">
              <div className="flex items-center gap-2.5 text-xs font-medium text-[var(--ink)]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-tint)] font-mono text-[11px] font-semibold text-[var(--accent-hover)]">
                  2
                </span>
                Review items that need clarification
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onJumpToTab("requirements")}
              >
                Review
              </Button>
            </li>
            <li className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-3">
              <div className="flex items-center gap-2.5 text-xs font-medium text-[var(--ink)]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-tint)] font-mono text-[11px] font-semibold text-[var(--accent-hover)]">
                  3
                </span>
                Edit and copy the brief
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onJumpToTab("brief")}
              >
                Brief
              </Button>
            </li>
          </ol>
        </div>

        <div
          className="flex flex-col justify-between rounded-[var(--radius-card-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 xl:col-span-7"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  Top questions to send
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Highest-priority gaps ready for your next client message.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleCopyQuestionsEmail()}
              >
                Copy all questions for the client
              </Button>
            </div>

            {emailToast && (
              <div
                role="status"
                aria-live="polite"
                className="mt-3 rounded-xl border border-[var(--confirmed-border)] bg-[var(--confirmed-tint)] px-3.5 py-2 text-xs font-medium text-[var(--confirmed-text)]"
              >
                {emailToast}
              </div>
            )}

            {topQuestions.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-6 text-center text-xs text-[var(--text-muted)]">
                No open clarification questions right now.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {topQuestions.map((q) => (
                  <li
                    key={q.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3"
                  >
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <Badge tone={PRIORITY_TONE[q.priority]}>
                        {q.priority} Priority
                      </Badge>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {q.id}
                      </span>
                    </div>
                    <p className="text-sm font-medium leading-snug text-[var(--ink)]">
                      {q.question}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

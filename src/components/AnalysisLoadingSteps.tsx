"use client";

import { useEffect, useState } from "react";

const LOADING_STEPS = [
  "Extracting requirements",
  "Verifying evidence",
  "Detecting ambiguities",
  "Identifying missing decisions",
  "Generating project brief",
] as const;

export function AnalysisLoadingSteps() {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveStep((prev) =>
        prev < LOADING_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 1400);

    return () => clearInterval(interval);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-spectwin-in space-y-5"
    >
      <div className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-raised)] p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Analysing Project Request
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Running structured extraction and evidence verification…
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[var(--accent-border)] bg-[var(--accent-subtle)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--info)]">
            Step {activeStep + 1} / {LOADING_STEPS.length}
          </span>
        </div>

        <ol className="space-y-2">
          {LOADING_STEPS.map((label, index) => {
            const isDone = index < activeStep;
            const isCurrent = index === activeStep;

            return (
              <li
                key={label}
                className={`flex items-center gap-3 rounded-[var(--radius-control)] border px-3.5 py-2.5 text-sm transition-colors duration-150 ${
                  isCurrent
                    ? "border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--text-primary)]"
                    : isDone
                    ? "border-[var(--confirmed-border)] bg-[var(--confirmed-bg)] text-[var(--confirmed)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-muted)]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-xs ${
                    isCurrent
                      ? "bg-blue-500/25 text-blue-200"
                      : isDone
                      ? "bg-emerald-500/20 text-[var(--confirmed)]"
                      : "bg-slate-800 text-[var(--text-muted)]"
                  }`}
                >
                  {isDone ? "✓" : index + 1}
                </span>
                <span className={isCurrent ? "font-medium" : ""}>{label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Skeleton placeholders for incoming results */}
      <div
        aria-hidden="true"
        className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-raised)]/60 p-5"
      >
        <div className="h-4 w-44 rounded bg-slate-800/80" />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-14 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-inset)]"
            />
          ))}
        </div>
        <div className="space-y-2 pt-2">
          <div className="h-20 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-inset)]" />
          <div className="h-20 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-inset)]" />
        </div>
      </div>
    </div>
  );
}

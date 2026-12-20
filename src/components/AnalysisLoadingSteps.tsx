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
      <div
        className="rounded-[var(--radius-card-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              Analysing Project Request
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Running structured extraction and evidence verification…
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 py-1 font-mono text-xs font-semibold text-[var(--accent-hover)]">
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
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors duration-150 ${
                  isCurrent
                    ? "border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--ink)]"
                    : isDone
                    ? "border-[var(--confirmed-border)] bg-[var(--confirmed-tint)] text-[var(--confirmed-text)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-muted)]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                    isCurrent
                      ? "bg-[var(--accent)] text-white"
                      : isDone
                      ? "bg-[var(--confirmed)] text-white"
                      : "bg-[var(--border-default)] text-[var(--text-secondary)]"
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

      {/* Shimmer skeleton placeholders */}
      <div
        aria-hidden="true"
        className="space-y-3 rounded-[var(--radius-card-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
      >
        <div className="skeleton-shimmer h-5 w-48 rounded-lg" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton-shimmer h-20 rounded-2xl" />
          ))}
        </div>
        <div className="space-y-2.5 pt-2">
          <div className="skeleton-shimmer h-24 rounded-2xl" />
          <div className="skeleton-shimmer h-24 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

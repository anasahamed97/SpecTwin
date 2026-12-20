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
    }, 1600);

    return () => clearInterval(interval);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-blue-900/50 bg-slate-900/80 p-6"
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-100">
          Analysing Project Request
        </h3>
        <span className="font-mono text-xs text-blue-400">
          Step {activeStep + 1} / {LOADING_STEPS.length}
        </span>
      </div>

      <ol className="space-y-2.5">
        {LOADING_STEPS.map((label, index) => {
          const isDone = index < activeStep;
          const isCurrent = index === activeStep;

          return (
            <li
              key={label}
              className={`flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                isCurrent
                  ? "border-blue-500/50 bg-blue-950/30 text-blue-100"
                  : isDone
                  ? "border-emerald-800/40 bg-emerald-950/20 text-emerald-300"
                  : "border-slate-800/80 bg-slate-950/40 text-slate-500"
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-xs ${
                  isCurrent
                    ? "bg-blue-500/20 text-blue-300 animate-pulse"
                    : isDone
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-slate-800 text-slate-500"
                }`}
              >
                {isDone ? "✓" : index + 1}
              </span>
              <span>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

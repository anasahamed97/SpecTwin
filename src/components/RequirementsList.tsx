"use client";

import { useState } from "react";
import {
  ConfidenceLevel,
  Requirement,
  RequirementClassification,
} from "@/lib/schemas/analysis";

type FilterValue = "ALL" | RequirementClassification;

const CLASSIFICATION_STYLES: Record<RequirementClassification, string> = {
  CONFIRMED:
    "border-emerald-700/60 bg-emerald-950/50 text-emerald-300",
  UNCLEAR: "border-amber-700/60 bg-amber-950/50 text-amber-300",
  MISSING: "border-red-700/60 bg-red-950/50 text-red-300",
};

const CONFIDENCE_STYLES: Record<ConfidenceLevel, string> = {
  High: "text-emerald-300",
  Medium: "text-amber-300",
  Low: "text-red-300",
};

export function RequirementsList({
  requirements,
}: {
  requirements: Requirement[];
}) {
  const [filter, setFilter] = useState<FilterValue>("ALL");

  const counts = {
    ALL: requirements.length,
    CONFIRMED: requirements.filter((r) => r.classification === "CONFIRMED")
      .length,
    UNCLEAR: requirements.filter((r) => r.classification === "UNCLEAR").length,
    MISSING: requirements.filter((r) => r.classification === "MISSING").length,
  };

  const filtered =
    filter === "ALL"
      ? requirements
      : requirements.filter((req) => req.classification === filter);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-100">
            Extracted Requirements
          </h3>
          <p className="text-xs text-slate-400">
            Atomic requirements verified against the original request wording.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "CONFIRMED", "UNCLEAR", "MISSING"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                filter === tab
                  ? "border-blue-500/60 bg-blue-600/20 text-blue-200"
                  : "border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              {tab === "ALL" ? "All" : tab} ({counts[tab]})
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
          No requirements match this classification filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => (
            <article
              key={req.id}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition-colors hover:border-slate-700"
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-blue-300">
                    {req.id}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      CLASSIFICATION_STYLES[req.classification]
                    }`}
                  >
                    {req.classification}
                  </span>
                  <span className="rounded-md border border-slate-700/80 bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-300">
                    {req.category}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="text-slate-400">
                    Confidence:{" "}
                    <span
                      className={`font-medium ${
                        CONFIDENCE_STYLES[req.confidence]
                      }`}
                    >
                      {req.confidence}
                    </span>
                  </span>
                  {req.classification !== "MISSING" && (
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                        req.evidenceVerified
                          ? "border-emerald-800/60 bg-emerald-950/40 text-emerald-300"
                          : "border-amber-800/60 bg-amber-950/40 text-amber-300"
                      }`}
                    >
                      {req.evidenceVerified
                        ? "Verified evidence"
                        : "Unverified evidence"}
                    </span>
                  )}
                </div>
              </div>

              <p className="text-sm font-medium text-slate-100">
                {req.description}
              </p>

              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                {req.explanation}
              </p>

              {req.sourceQuote && (
                <blockquote className="mt-3 rounded-lg border-l-2 border-blue-500/60 bg-slate-950/70 px-3 py-2 font-mono text-xs text-slate-300">
                  &ldquo;{req.sourceQuote}&rdquo;
                </blockquote>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

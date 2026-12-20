"use client";

import { useState } from "react";
import {
  ConfidenceLevel,
  Requirement,
  RequirementCategory,
  RequirementCategorySchema,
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

interface RequirementsListProps {
  requirements: Requirement[];
  onEditRequirement: (
    id: string,
    patch: { description?: string; sourceQuote?: string }
  ) => void;
  onChangeClassification: (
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
}

export function RequirementsList({
  requirements,
  onEditRequirement,
  onChangeClassification,
  onAddRequirement,
  onRemoveRequirement,
}: RequirementsListProps) {
  const [filter, setFilter] = useState<FilterValue>("ALL");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState("");
  const [editQuote, setEditQuote] = useState("");
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newDesc, setNewDesc] = useState("");
  const [newQuote, setNewQuote] = useState("");
  const [newCategory, setNewCategory] =
    useState<RequirementCategory>("Functional");
  const [newClassification, setNewClassification] =
    useState<RequirementClassification>("CONFIRMED");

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

  function startEdit(req: Requirement) {
    setEditingId(req.id);
    setEditDesc(req.description);
    setEditQuote(req.sourceQuote);
  }

  function saveEdit(id: string) {
    if (!editDesc.trim()) return;
    onEditRequirement(id, {
      description: editDesc.trim(),
      sourceQuote: editQuote.trim(),
    });
    setEditingId(null);
  }

  function handleAddSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!newDesc.trim()) return;
    onAddRequirement({
      description: newDesc.trim(),
      sourceQuote: newQuote.trim(),
      category: newCategory,
      classification: newClassification,
    });
    setNewDesc("");
    setNewQuote("");
    setShowAddForm(false);
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-100">
            Extracted Requirements
          </h3>
          <p className="text-xs text-slate-400">
            Edit descriptions, adjust classifications, or add/remove
            requirements. Changes update the Project Brief immediately.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-blue-500/50 bg-blue-600/20 px-3 py-1.5 text-xs font-medium text-blue-200 transition-colors hover:bg-blue-600/30"
        >
          {showAddForm ? "Cancel" : "+ Add Requirement"}
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="space-y-3 rounded-xl border border-blue-800/50 bg-slate-900/90 p-4"
        >
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-300">
            Add Custom Requirement
          </div>
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Requirement description..."
            required
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
          <input
            type="text"
            value={newQuote}
            onChange={(e) => setNewQuote(e.target.value)}
            placeholder="Optional verbatim quote from original request..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-200 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={newCategory}
              onChange={(e) =>
                setNewCategory(e.target.value as RequirementCategory)
              }
              aria-label="New requirement category"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
            >
              {RequirementCategorySchema.options.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <select
              value={newClassification}
              onChange={(e) =>
                setNewClassification(
                  e.target.value as RequirementClassification
                )
              }
              aria-label="New requirement classification"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
            >
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="UNCLEAR">UNCLEAR</option>
              <option value="MISSING">MISSING</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
            >
              Save Requirement
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(["ALL", "CONFIRMED", "UNCLEAR", "MISSING"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              filter === tab
                ? "border-blue-500/60 bg-blue-600/20 text-blue-200"
                : "border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200"
            }`}
          >
            {tab === "ALL" ? "All" : tab} ({counts[tab]})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
          No requirements match this classification filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => {
            const isEditing = editingId === req.id;
            const isConfirmingRemove = confirmRemoveId === req.id;

            return (
              <article
                key={req.id}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition-colors hover:border-slate-700"
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-blue-300">
                      {req.id}
                    </span>

                    <select
                      aria-label={`Classification for ${req.id}`}
                      value={req.classification}
                      onChange={(e) =>
                        onChangeClassification(
                          req.id,
                          e.target.value as RequirementClassification
                        )
                      }
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold focus:outline-none ${
                        CLASSIFICATION_STYLES[req.classification]
                      }`}
                    >
                      <option value="CONFIRMED" className="bg-slate-900">
                        CONFIRMED
                      </option>
                      <option value="UNCLEAR" className="bg-slate-900">
                        UNCLEAR
                      </option>
                      <option value="MISSING" className="bg-slate-900">
                        MISSING
                      </option>
                    </select>

                    <span className="rounded-md border border-slate-700/80 bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-300">
                      {req.category}
                    </span>

                    {req.origin === "user" && (
                      <span className="rounded-md border border-blue-700/60 bg-blue-950/50 px-2 py-0.5 text-[11px] text-blue-200">
                        Added by you
                      </span>
                    )}
                    {req.edited && (
                      <span className="rounded-md border border-purple-700/60 bg-purple-950/50 px-2 py-0.5 text-[11px] text-purple-200">
                        Edited
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span
                      className="text-slate-400"
                      title="Measures how confident the system is that this requirement was accurately extracted and classified (separate from how vague the requirement is)."
                    >
                      Extraction confidence:{" "}
                      <span
                        className={`font-medium ${
                          CONFIDENCE_STYLES[req.confidence]
                        }`}
                      >
                        {req.confidence}
                      </span>
                    </span>
                    {req.classification === "MISSING" && !req.sourceQuote ? (
                      <span className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                        Not stated in the request
                      </span>
                    ) : (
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

                {isEditing ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full rounded-lg border border-blue-500/60 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editQuote}
                      onChange={(e) => setEditQuote(e.target.value)}
                      placeholder="Source quote (optional)"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-300 focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => saveEdit(req.id)}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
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
                  </>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-800/80 pt-2.5">
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(req)}
                      className="rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Edit
                    </button>
                  )}

                  {isConfirmingRemove ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveRequirement(req.id);
                          setConfirmRemoveId(null);
                        }}
                        className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-500"
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(req.id)}
                      className="rounded-md border border-red-900/60 bg-red-950/30 px-2.5 py-1 text-xs text-red-300 hover:bg-red-950/60"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

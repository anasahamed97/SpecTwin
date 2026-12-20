"use client";

import { useState } from "react";
import {
  Badge,
  Button,
  EmptyState,
  SectionHeader,
} from "@/components/ui/primitives";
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
    "border-[var(--confirmed-border)] bg-[var(--confirmed-tint)] text-[var(--confirmed-text)]",
  UNCLEAR:
    "border-[var(--unclear-border)] bg-[var(--unclear-tint)] text-[var(--unclear-text)]",
  MISSING:
    "border-[var(--missing-border)] bg-[var(--missing-tint)] text-[var(--missing-text)]",
};

const CLASSIFICATION_HELPER: Record<RequirementClassification, string> = {
  CONFIRMED: "clearly stated",
  UNCLEAR: "needs a measurable detail",
  MISSING: "not specified",
};

const LEFT_BAR_STYLES: Record<RequirementClassification, string> = {
  CONFIRMED: "border-l-4 border-l-[var(--confirmed)]",
  UNCLEAR: "border-l-4 border-l-[var(--unclear)]",
  MISSING: "border-l-4 border-l-[var(--missing)]",
};

const CONFIDENCE_STYLES: Record<ConfidenceLevel, string> = {
  High: "text-[var(--confirmed-text)]",
  Medium: "text-[var(--unclear-text)]",
  Low: "text-[var(--missing-text)]",
};

interface RequirementsListProps {
  requirements: Requirement[];
  activeHighlightQuote?: string | null;
  onHighlightQuote?: (quote: string | null) => void;
  speechSupported?: boolean;
  onReadAloud?: (visibleRequirements: Requirement[]) => void;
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
  activeHighlightQuote = null,
  onHighlightQuote,
  speechSupported = false,
  onReadAloud,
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
    <section className="animate-spectwin-in space-y-4">
      <SectionHeader
        title="Extracted Requirements"
        description="Hover, focus, or tap a requirement with a verified quote to highlight it in the original request. Edits update the Project Brief live."
        actions={
          <>
            {speechSupported && onReadAloud && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={filtered.length === 0}
                onClick={() => onReadAloud(filtered)}
              >
                Read aloud
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-hover)] hover:bg-indigo-100"
            >
              {showAddForm ? "Cancel" : "+ Add Requirement"}
            </Button>
          </>
        }
      />

      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="animate-spectwin-in space-y-3 rounded-[var(--radius-card)] border border-[var(--accent-border)] bg-[var(--bg-surface)] p-4"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-hover)]">
            Add Custom Requirement
          </div>
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Requirement description..."
            required
            className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <input
            type="text"
            value={newQuote}
            onChange={(e) => setNewQuote(e.target.value)}
            placeholder="Optional verbatim quote from original request..."
            className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2 font-mono text-xs text-[var(--text-secondary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={newCategory}
              onChange={(e) =>
                setNewCategory(e.target.value as RequirementCategory)
              }
              aria-label="New requirement category"
              className="min-h-[40px] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--ink)]"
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
              className="min-h-[40px] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--ink)]"
            >
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="UNCLEAR">UNCLEAR</option>
              <option value="MISSING">MISSING</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="submit" variant="primary" size="sm">
              Save Requirement
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(["ALL", "CONFIRMED", "UNCLEAR", "MISSING"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`min-h-[38px] sm:min-h-[34px] rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 ${
              filter === tab
                ? "border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-hover)]"
                : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-soft)]"
            }`}
          >
            {tab === "ALL" ? "All" : tab} ({counts[tab]})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No requirements match this filter"
          description="Choose another classification filter or add a custom requirement."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => {
            const isEditing = editingId === req.id;
            const isConfirmingRemove = confirmRemoveId === req.id;
            const isHighlighted =
              Boolean(req.sourceQuote) &&
              req.evidenceVerified &&
              activeHighlightQuote === req.sourceQuote;

            return (
              <article
                key={req.id}
                tabIndex={req.evidenceVerified && req.sourceQuote ? 0 : undefined}
                onMouseEnter={() => {
                  if (req.evidenceVerified && req.sourceQuote) {
                    onHighlightQuote?.(req.sourceQuote);
                  }
                }}
                onMouseLeave={() => {
                  if (req.evidenceVerified && req.sourceQuote) {
                    onHighlightQuote?.(null);
                  }
                }}
                onFocus={() => {
                  if (req.evidenceVerified && req.sourceQuote) {
                    onHighlightQuote?.(req.sourceQuote);
                  }
                }}
                onClick={() => {
                  if (req.evidenceVerified && req.sourceQuote) {
                    onHighlightQuote?.(req.sourceQuote);
                  }
                }}
                className={`group rounded-[var(--radius-card)] border bg-[var(--bg-surface)] p-4 sm:p-5 transition-all duration-150 ${
                  LEFT_BAR_STYLES[req.classification]
                } ${
                  isHighlighted
                    ? "border-[var(--accent-border)] bg-[var(--bg-soft)]/50"
                    : "border-[var(--border-default)] hover:border-[var(--border-strong)]"
                }`}
                style={{ boxShadow: "var(--shadow-card)" }}
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--accent-hover)]">
                      {req.id}
                    </span>

                    <select
                      aria-label={`Classification for ${req.id}`}
                      value={req.classification}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onChangeClassification(
                          req.id,
                          e.target.value as RequirementClassification
                        )
                      }
                      className={`min-h-[28px] rounded-full border px-2.5 py-0.5 text-[11px] font-semibold focus:outline-none ${
                        CLASSIFICATION_STYLES[req.classification]
                      }`}
                    >
                      <option value="CONFIRMED" className="bg-white text-[#0F1226]">
                        CONFIRMED
                      </option>
                      <option value="UNCLEAR" className="bg-white text-[#0F1226]">
                        UNCLEAR
                      </option>
                      <option value="MISSING" className="bg-white text-[#0F1226]">
                        MISSING
                      </option>
                    </select>

                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      {CLASSIFICATION_HELPER[req.classification]}
                    </span>

                    <Badge tone="neutral">{req.category}</Badge>

                    {req.origin === "user" && (
                      <Badge tone="accent">Added by you</Badge>
                    )}
                    {req.edited && <Badge tone="edited">Edited</Badge>}
                  </div>

                  <span
                    className="text-[11px] text-[var(--text-muted)]"
                    title="Measures how confident the system is that this requirement was accurately extracted and classified (separate from how vague the requirement is)."
                  >
                    Extraction confidence:{" "}
                    <span
                      className={`font-semibold ${
                        CONFIDENCE_STYLES[req.confidence]
                      }`}
                    >
                      {req.confidence}
                    </span>
                  </span>
                </div>

                {isEditing ? (
                  <div
                    className="space-y-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full rounded-xl border border-[var(--accent-border)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--ink)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editQuote}
                      onChange={(e) => setEditQuote(e.target.value)}
                      placeholder="Source quote (optional)"
                      className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-1.5 font-mono text-xs text-[var(--text-secondary)] focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => saveEdit(req.id)}
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="text-[15px] font-semibold leading-snug text-[var(--ink)]">
                      {req.description}
                    </p>

                    {req.sourceQuote ? (
                      <blockquote className="mt-3 rounded-xl border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--accent)] bg-[var(--bg-page)] px-3.5 py-2.5">
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                            From your request
                          </span>
                          <Badge
                            tone={req.evidenceVerified ? "confirmed" : "unclear"}
                          >
                            {req.evidenceVerified
                              ? "Verified evidence"
                              : "Unverified evidence"}
                          </Badge>
                        </div>
                        <p className="font-mono text-xs leading-relaxed text-[var(--text-secondary)]">
                          &ldquo;{req.sourceQuote}&rdquo;
                        </p>
                      </blockquote>
                    ) : (
                      <div className="mt-2.5">
                        {req.classification === "MISSING" ? (
                          <Badge tone="neutral">
                            Not stated in the request
                          </Badge>
                        ) : (
                          <Badge tone="unclear">Unverified evidence</Badge>
                        )}
                      </div>
                    )}

                    <details
                      className="mt-2.5 text-xs"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <summary className="cursor-pointer select-none font-medium text-[var(--accent-hover)] hover:underline">
                        Why?
                      </summary>
                      <p className="mt-1.5 rounded-lg bg-[var(--bg-soft)] px-3 py-2 leading-relaxed text-[var(--text-secondary)]">
                        {req.explanation}
                      </p>
                    </details>
                  </>
                )}

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-[var(--border-subtle)] pt-2.5 opacity-100 transition-opacity duration-150 sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                >
                  {!isEditing && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => startEdit(req)}
                    >
                      Edit
                    </Button>
                  )}

                  {isConfirmingRemove ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                          onRemoveRequirement(req.id);
                          setConfirmRemoveId(null);
                        }}
                      >
                        Confirm Remove
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmRemoveId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmRemoveId(req.id)}
                      className="text-[var(--missing-text)] hover:bg-[var(--missing-tint)]"
                    >
                      Remove
                    </Button>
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

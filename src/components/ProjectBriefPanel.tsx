"use client";

import { useMemo, useState } from "react";
import { SpeechPlaybackControls } from "@/components/SpeechPlaybackControls";
import { Button } from "@/components/ui/primitives";
import { generateBriefMarkdown } from "@/lib/brief/generateBriefMarkdown";
import { AnalysisResult, ProjectBrief } from "@/lib/schemas/analysis";
import { SpeechStatus } from "@/lib/voice/useSpeechSynthesis";

interface BriefSpeechProps {
  isSupported: boolean;
  isActive: boolean;
  status: SpeechStatus;
  error: string | null;
  onReadAloud: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

interface ProjectBriefPanelProps {
  analysis: AnalysisResult;
  onUpdateBrief: (patch: Partial<ProjectBrief>) => void;
  speech?: BriefSpeechProps;
}

function copyWithFallback(text: string): boolean {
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
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export function ProjectBriefPanel({
  analysis,
  onUpdateBrief,
  speech,
}: ProjectBriefPanelProps) {
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const markdown = useMemo(() => generateBriefMarkdown(analysis), [analysis]);

  function showToast(type: "success" | "error", message: string) {
    setToast({ type, message });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 3500);
  }

  async function handleCopyBrief() {
    let copied = false;
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      try {
        await navigator.clipboard.writeText(markdown);
        copied = true;
      } catch {
        copied = copyWithFallback(markdown);
      }
    } else {
      copied = copyWithFallback(markdown);
    }

    if (copied) {
      showToast("success", "Project brief copied as Markdown.");
    } else {
      showToast(
        "error",
        "Clipboard access was blocked. Please select and copy from the Markdown preview below."
      );
    }
  }

  function handleDownloadMarkdown() {
    const slug = (analysis.project.name || "spectwin-brief")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const filename = `${slug || "spectwin-brief"}-brief.md`;
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  const linesToText = (items: string[]) => items.join("\n");
  const textToLines = (text: string) =>
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

  return (
    <section className="animate-spectwin-in mx-auto max-w-3xl space-y-5 pb-20 sm:pb-8">
      {/* Sticky document action bar (desktop top, mobile friendly) */}
      <div
        className="sticky top-16 z-10 flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-surface)]/95 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <div>
          <h3 className="text-base font-semibold text-[var(--ink)]">
            Editable Project Brief
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            9-section specification document synced live with your edits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {speech?.isSupported &&
            (speech.isActive ? (
              <SpeechPlaybackControls
                status={speech.status}
                onPause={speech.onPause}
                onResume={speech.onResume}
                onStop={speech.onStop}
              />
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={speech.onReadAloud}
              >
                Read brief aloud
              </Button>
            ))}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleDownloadMarkdown}
          >
            Download as .md
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => void handleCopyBrief()}
          >
            Copy Brief
          </Button>
        </div>
      </div>

      {speech?.error && (
        <p role="alert" className="text-xs font-medium text-[var(--missing-text)]">
          {speech.error}
        </p>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-spectwin-in rounded-xl border px-4 py-2.5 text-xs font-medium ${
            toast.type === "success"
              ? "border-[var(--confirmed-border)] bg-[var(--confirmed-tint)] text-[var(--confirmed-text)]"
              : "border-[var(--missing-border)] bg-[var(--missing-tint)] text-[var(--missing-text)]"
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Document editor card */}
      <div
        className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-card-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)]"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <div className="p-5">
          <label
            htmlFor="brief-overview"
            className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            1. Project Overview
          </label>
          <textarea
            id="brief-overview"
            rows={3}
            value={analysis.brief.overview}
            onChange={(e) => onUpdateBrief({ overview: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="p-5">
          <label
            htmlFor="brief-objectives"
            className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            2. Project Objectives (one per line)
          </label>
          <textarea
            id="brief-objectives"
            rows={Math.max(4, analysis.brief.objectives.length + 1)}
            value={linesToText(analysis.brief.objectives)}
            onChange={(e) =>
              onUpdateBrief({ objectives: textToLines(e.target.value) })
            }
            placeholder="Enter each objective on a new line..."
            className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="p-5">
          <label
            htmlFor="brief-constraints"
            className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            7. Technical Constraints (one per line)
          </label>
          <textarea
            id="brief-constraints"
            rows={Math.max(3, analysis.brief.technicalConstraints.length + 1)}
            value={linesToText(analysis.brief.technicalConstraints)}
            onChange={(e) =>
              onUpdateBrief({
                technicalConstraints: textToLines(e.target.value),
              })
            }
            placeholder="Enter each technical constraint on a new line..."
            className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="p-5">
          <label
            htmlFor="brief-assumptions"
            className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            9. Assumptions Requiring Approval (one per line)
          </label>
          <textarea
            id="brief-assumptions"
            rows={Math.max(
              3,
              analysis.brief.assumptionsRequiringApproval.length + 1
            )}
            value={linesToText(analysis.brief.assumptionsRequiringApproval)}
            onChange={(e) =>
              onUpdateBrief({
                assumptionsRequiringApproval: textToLines(e.target.value),
              })
            }
            placeholder="Enter each assumption on a new line..."
            className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>

      {/* Document preview */}
      <div
        className="rounded-[var(--radius-card-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Live 9-Section Markdown Brief
          </span>
          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
            {markdown.length.toLocaleString()} chars
          </span>
        </div>
        <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[var(--bg-page)] p-4 font-mono text-xs leading-6 text-[var(--text-secondary)]">
          {markdown}
        </pre>
      </div>
    </section>
  );
}

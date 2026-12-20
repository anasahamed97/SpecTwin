"use client";

import { useMemo, useState } from "react";
import { SpeechPlaybackControls } from "@/components/SpeechPlaybackControls";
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
    <section className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-100">
            Editable Project Brief
          </h3>
          <p className="text-xs text-slate-400">
            Generated live from your workspace state. Edits anywhere update
            this 9-section brief immediately.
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
              <button
                type="button"
                onClick={speech.onReadAloud}
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-700"
              >
                Read brief aloud
              </button>
            ))}
          <button
            type="button"
            onClick={() => void handleCopyBrief()}
            className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
          >
            Copy Brief
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-700"
          >
            Download as .md
          </button>
        </div>
      </div>

      {speech?.error && (
        <p role="alert" className="text-xs text-red-300">
          {speech.error}
        </p>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
            toast.type === "success"
              ? "border-emerald-700/60 bg-emerald-950/60 text-emerald-200"
              : "border-red-700/60 bg-red-950/60 text-red-200"
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div>
          <label
            htmlFor="brief-overview"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
          >
            1. Project Overview
          </label>
          <textarea
            id="brief-overview"
            rows={3}
            value={analysis.brief.overview}
            onChange={(e) => onUpdateBrief({ overview: e.target.value })}
            className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="brief-objectives"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
          >
            2. Project Objectives (one per line)
          </label>
          <textarea
            id="brief-objectives"
            rows={3}
            value={linesToText(analysis.brief.objectives)}
            onChange={(e) =>
              onUpdateBrief({ objectives: textToLines(e.target.value) })
            }
            placeholder="Enter each objective on a new line..."
            className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="brief-constraints"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
          >
            7. Technical Constraints (one per line)
          </label>
          <textarea
            id="brief-constraints"
            rows={2}
            value={linesToText(analysis.brief.technicalConstraints)}
            onChange={(e) =>
              onUpdateBrief({
                technicalConstraints: textToLines(e.target.value),
              })
            }
            placeholder="Enter each technical constraint on a new line..."
            className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="brief-assumptions"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
          >
            9. Assumptions Requiring Approval (one per line)
          </label>
          <textarea
            id="brief-assumptions"
            rows={2}
            value={linesToText(analysis.brief.assumptionsRequiringApproval)}
            onChange={(e) =>
              onUpdateBrief({
                assumptionsRequiringApproval: textToLines(e.target.value),
              })
            }
            placeholder="Enter each assumption on a new line..."
            className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Live 9-Section Markdown Brief
          </span>
          <span className="font-mono text-[11px] text-slate-500">
            {markdown.length.toLocaleString()} chars
          </span>
        </div>
        <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-800/80 bg-slate-900/60 p-4 font-mono text-xs leading-relaxed text-slate-200">
          {markdown}
        </pre>
      </div>
    </section>
  );
}

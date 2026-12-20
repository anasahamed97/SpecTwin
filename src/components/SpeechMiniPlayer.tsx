"use client";

import {
  SPEECH_RATE_OPTIONS,
  SpeechRate,
  SpeechStatus,
} from "@/lib/voice/useSpeechSynthesis";

interface SpeechMiniPlayerProps {
  label: string;
  status: SpeechStatus;
  rate: SpeechRate;
  onRateChange: (rate: SpeechRate) => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

export function SpeechMiniPlayer({
  label,
  status,
  rate,
  onRateChange,
  onPause,
  onResume,
  onStop,
}: SpeechMiniPlayerProps) {
  if (status === "idle") {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Read-aloud mini player"
      data-testid="speech-mini-player"
      className="animate-spectwin-in fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]/95 px-4 py-2.5 backdrop-blur-md"
      style={{ boxShadow: "var(--shadow-elevated)" }}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
            status === "speaking"
              ? "animate-pulse bg-[var(--accent)]"
              : "bg-[var(--unclear)]"
          }`}
        />
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-[var(--ink)]">
            {label}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {status === "speaking" ? "Reading aloud" : "Paused"}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <select
          aria-label="Playback speed"
          value={rate}
          onChange={(e) => onRateChange(Number(e.target.value) as SpeechRate)}
          className="min-h-[34px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-soft)] px-2 text-xs font-medium text-[var(--ink)]"
        >
          {SPEECH_RATE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}x
            </option>
          ))}
        </select>

        {status === "speaking" ? (
          <button
            type="button"
            onClick={onPause}
            className="min-h-[34px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-soft)] px-3 py-1 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--accent-tint)]"
          >
            Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={onResume}
            className="min-h-[34px] rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
          >
            Resume
          </button>
        )}

        <button
          type="button"
          onClick={onStop}
          className="min-h-[34px] rounded-lg border border-[var(--missing-border)] bg-[var(--missing-tint)] px-3 py-1 text-xs font-medium text-[var(--missing-text)] transition-colors hover:bg-red-100"
        >
          Stop
        </button>
      </div>
    </div>
  );
}

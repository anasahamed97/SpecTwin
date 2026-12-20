"use client";

import { SpeechStatus } from "@/lib/voice/useSpeechSynthesis";

interface SpeechPlaybackControlsProps {
  status: SpeechStatus;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

export function SpeechPlaybackControls({
  status,
  onPause,
  onResume,
  onStop,
}: SpeechPlaybackControlsProps) {
  if (status === "idle") {
    return null;
  }

  return (
    <div
      role="group"
      aria-label="Read-aloud playback controls"
      className="inline-flex items-center gap-1.5"
    >
      {status === "speaking" ? (
        <button
          type="button"
          onClick={onPause}
          className="inline-flex min-h-[38px] sm:min-h-[34px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--bg-soft)]"
        >
          Pause
        </button>
      ) : (
        <button
          type="button"
          onClick={onResume}
          className="inline-flex min-h-[38px] sm:min-h-[34px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent)] px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
        >
          Resume
        </button>
      )}
      <button
        type="button"
        onClick={onStop}
        className="inline-flex min-h-[38px] sm:min-h-[34px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--missing-border)] bg-[var(--missing-tint)] px-3 py-1 text-xs font-medium text-[var(--missing-text)] transition-colors hover:bg-red-100"
      >
        Stop
      </button>
    </div>
  );
}

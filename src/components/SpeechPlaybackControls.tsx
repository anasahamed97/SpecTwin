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
          className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-700"
        >
          Pause
        </button>
      ) : (
        <button
          type="button"
          onClick={onResume}
          className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-blue-500/60 bg-blue-600/20 px-3 py-1 text-xs font-medium text-blue-200 transition-colors hover:bg-blue-600/30"
        >
          Resume
        </button>
      )}
      <button
        type="button"
        onClick={onStop}
        className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-red-800/70 bg-red-950/50 px-3 py-1 text-xs font-medium text-red-200 transition-colors hover:bg-red-900/60"
      >
        Stop
      </button>
    </div>
  );
}

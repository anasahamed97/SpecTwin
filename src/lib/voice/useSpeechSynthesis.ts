"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { selectPreferredVoice } from "@/lib/voice/voiceHelpers";

export type SpeechSessionId =
  | "overview"
  | "requirements"
  | "ambiguities"
  | "missingDecisions"
  | "deliverables"
  | "questions"
  | "brief"
  | null;

export type SpeechStatus = "idle" | "speaking" | "paused";
export type SpeechRate = 0.9 | 1 | 1.25;

export const SPEECH_RATE_OPTIONS: ReadonlyArray<SpeechRate> = [0.9, 1, 1.25];

export const SPEECH_SESSION_LABELS: Record<
  Exclude<SpeechSessionId, null>,
  string
> = {
  overview: "Overview summary",
  requirements: "Requirements",
  ambiguities: "Ambiguities",
  missingDecisions: "Missing decisions",
  deliverables: "Deliverables",
  questions: "Client questions",
  brief: "Project brief",
};

interface SpeechControllerState {
  isSupported: boolean;
  activeSessionId: SpeechSessionId;
  activeLabel: string | null;
  status: SpeechStatus;
  rate: SpeechRate;
  error: string | null;
  speak: (
    sessionId: Exclude<SpeechSessionId, null>,
    chunks: string[],
    rateOverride?: SpeechRate
  ) => void;
  setRate: (nextRate: SpeechRate) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

const CHUNK_PAUSE_MS = 250;

export function useSpeechSynthesisController(): SpeechControllerState {
  const [isSupported, setIsSupported] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<SpeechSessionId>(null);
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [rate, setRateState] = useState<SpeechRate>(1);
  const [error, setError] = useState<string | null>(null);

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const runTokenRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const rateRef = useRef<SpeechRate>(1);

  const clearScheduledTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    runTokenRef.current += 1;
    clearScheduledTimer();
    if (typeof window !== "undefined" && Boolean(window.speechSynthesis)) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancellation errors in restricted browsers
      }
    }
    if (mountedRef.current) {
      setActiveSessionId(null);
      setStatus("idle");
    }
  }, [clearScheduledTimer]);

  const setRate = useCallback((nextRate: SpeechRate) => {
    rateRef.current = nextRate;
    setRateState(nextRate);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const supported =
      typeof window !== "undefined" &&
      Boolean(window.speechSynthesis) &&
      typeof window.SpeechSynthesisUtterance === "function";

    queueMicrotask(() => {
      if (mountedRef.current) {
        setIsSupported(supported);
      }
    });

    if (!supported) {
      return () => {
        mountedRef.current = false;
      };
    }

    const synth = window.speechSynthesis;
    const loadVoices = () => {
      try {
        voicesRef.current = synth.getVoices();
      } catch {
        voicesRef.current = [];
      }
    };
    loadVoices();

    const handleVoicesChanged = () => loadVoices();
    if (typeof synth.addEventListener === "function") {
      synth.addEventListener("voiceschanged", handleVoicesChanged);
    }

    return () => {
      mountedRef.current = false;
      runTokenRef.current += 1;
      clearScheduledTimer();
      try {
        synth.cancel();
      } catch {
        // Ignore unmount cancel errors
      }
      if (typeof synth.removeEventListener === "function") {
        synth.removeEventListener("voiceschanged", handleVoicesChanged);
      }
    };
  }, [clearScheduledTimer]);

  const speak = useCallback(
    (
      sessionId: Exclude<SpeechSessionId, null>,
      chunks: string[],
      rateOverride?: SpeechRate
    ) => {
      if (
        typeof window === "undefined" ||
        !window.speechSynthesis ||
        typeof window.SpeechSynthesisUtterance !== "function"
      ) {
        setError("Read-aloud is not supported in this browser.");
        return;
      }

      const cleanChunks = chunks.map((c) => c.trim()).filter(Boolean);
      if (cleanChunks.length === 0) {
        setError("There is no content to read aloud.");
        return;
      }

      if (rateOverride !== undefined) {
        rateRef.current = rateOverride;
        setRateState(rateOverride);
      }

      // Cancel any previous session before starting the new one
      runTokenRef.current += 1;
      const myToken = runTokenRef.current;
      clearScheduledTimer();
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }

      setError(null);
      setActiveSessionId(sessionId);
      setStatus("speaking");

      const synth = window.speechSynthesis;
      const combinedText = cleanChunks.join(" ");
      const preferredVoice = selectPreferredVoice(
        voicesRef.current.length > 0 ? voicesRef.current : synth.getVoices(),
        combinedText
      );

      let index = 0;
      const speakNext = () => {
        if (runTokenRef.current !== myToken || !mountedRef.current) {
          return;
        }
        if (index >= cleanChunks.length) {
          setActiveSessionId(null);
          setStatus("idle");
          return;
        }

        const chunk = cleanChunks[index];
        index += 1;

        const utterance = new window.SpeechSynthesisUtterance(chunk);
        utterance.rate = rateRef.current;
        if (preferredVoice) {
          utterance.voice = preferredVoice;
          utterance.lang = preferredVoice.lang;
        }

        utterance.onend = () => {
          if (runTokenRef.current !== myToken || !mountedRef.current) return;
          if (index < cleanChunks.length) {
            timerRef.current = setTimeout(speakNext, CHUNK_PAUSE_MS);
          } else {
            setActiveSessionId(null);
            setStatus("idle");
          }
        };

        utterance.onerror = (event) => {
          if (runTokenRef.current !== myToken || !mountedRef.current) return;
          if (event?.error === "canceled" || event?.error === "interrupted") {
            return;
          }
          setError("Read-aloud playback encountered an error.");
          setActiveSessionId(null);
          setStatus("idle");
        };

        try {
          synth.speak(utterance);
        } catch {
          setError("Unable to start read-aloud playback in this browser.");
          setActiveSessionId(null);
          setStatus("idle");
        }
      };

      speakNext();
    },
    [clearScheduledTimer]
  );

  const pause = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      Boolean(window.speechSynthesis) &&
      status === "speaking"
    ) {
      try {
        window.speechSynthesis.pause();
        setStatus("paused");
      } catch {
        // Ignore unsupported pause
      }
    }
  }, [status]);

  const resume = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      Boolean(window.speechSynthesis) &&
      status === "paused"
    ) {
      try {
        window.speechSynthesis.resume();
        setStatus("speaking");
      } catch {
        // Ignore unsupported resume
      }
    }
  }, [status]);

  return {
    isSupported,
    activeSessionId,
    activeLabel: activeSessionId
      ? SPEECH_SESSION_LABELS[activeSessionId]
      : null,
    status,
    rate,
    error,
    speak,
    setRate,
    pause,
    resume,
    stop,
  };
}

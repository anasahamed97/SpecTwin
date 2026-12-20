"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  appendTranscriptWithLimit,
  dedupeFinalResults,
  DEFAULT_VOICE_LANGUAGE,
  loadVoiceLanguage,
  mapRecognitionError,
  saveVoiceLanguage,
  VoiceLanguageCode,
} from "@/lib/voice/voiceHelpers";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export type RecognitionStatus = "idle" | "listening" | "error";

interface UseSpeechRecognitionOptions {
  maxLength: number;
  getCurrentText: () => string;
  onCommitText: (nextText: string) => void;
}

export function useSpeechRecognition({
  maxLength,
  getCurrentText,
  onCommitText,
}: UseSpeechRecognitionOptions) {
  const [isSupported, setIsSupported] = useState(false);
  const [language, setLanguageState] = useState<VoiceLanguageCode>(
    DEFAULT_VOICE_LANGUAGE
  );
  const [status, setStatus] = useState<RecognitionStatus>("idle");
  const [hasError, setHasError] = useState(false);
  const [interimPreview, setInterimPreview] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const committedIndicesRef = useRef<Set<number>>(new Set());
  const pendingFinalsRef = useRef<string[]>([]);
  const cancelledRef = useRef(false);
  const mountedRef = useRef(true);
  const getCurrentTextRef = useRef(getCurrentText);
  const onCommitTextRef = useRef(onCommitText);

  useEffect(() => {
    getCurrentTextRef.current = getCurrentText;
    onCommitTextRef.current = onCommitText;
  }, [getCurrentText, onCommitText]);

  const flushPendingFinals = useCallback(() => {
    if (cancelledRef.current || pendingFinalsRef.current.length === 0) {
      pendingFinalsRef.current = [];
      return false;
    }

    const toAppend = pendingFinalsRef.current.join(" ");
    pendingFinalsRef.current = [];

    const current = getCurrentTextRef.current();
    const result = appendTranscriptWithLimit(current, toAppend, maxLength);
    onCommitTextRef.current(result.nextText);

    if (result.limitReached && result.truncated) {
      if (mountedRef.current) {
        setStatusMessage(
          `Character limit of ${maxLength.toLocaleString()} reached. Voice input stopped so existing text is preserved.`
        );
      }
      return true;
    }

    return false;
  }, [maxLength]);

  const cleanupInstance = useCallback(() => {
    const inst = recognitionRef.current;
    if (inst) {
      inst.onresult = null;
      inst.onerror = null;
      inst.onend = null;
      recognitionRef.current = null;
    }
  }, []);

  /**
   * Cancels active recognition immediately via abort() and discards all
   * uncommitted interim/pending transcripts (used on Analyse, New analysis, unmount).
   */
  const cancelListening = useCallback(() => {
    cancelledRef.current = true;
    pendingFinalsRef.current = [];
    committedIndicesRef.current = new Set();

    const inst = recognitionRef.current;
    if (inst) {
      try {
        inst.abort();
      } catch {
        // Ignore abort errors
      }
    }
    cleanupInstance();

    if (mountedRef.current) {
      setInterimPreview("");
      setStatus((prev) => (prev === "listening" ? "idle" : prev));
    }
  }, [cleanupInstance]);

  /**
   * Stops active recognition gracefully via stop() so captured speech is
   * finalized and committed once in onend (used when the user clicks Stop).
   */
  const stopListening = useCallback(() => {
    const inst = recognitionRef.current;
    if (!inst) {
      setInterimPreview("");
      setStatus("idle");
      return;
    }
    try {
      inst.stop();
    } catch {
      flushPendingFinals();
      cleanupInstance();
      setInterimPreview("");
      setStatus("idle");
    }
  }, [cleanupInstance, flushPendingFinals]);

  useEffect(() => {
    mountedRef.current = true;
    queueMicrotask(() => {
      if (!mountedRef.current) return;
      setIsSupported(getSpeechRecognitionCtor() !== null);
      setLanguageState(loadVoiceLanguage());
    });

    return () => {
      mountedRef.current = false;
      cancelledRef.current = true;
      pendingFinalsRef.current = [];
      const inst = recognitionRef.current;
      if (inst) {
        inst.onresult = null;
        inst.onerror = null;
        inst.onend = null;
        try {
          inst.abort();
        } catch {
          // Ignore unmount abort errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const setLanguage = useCallback((nextLang: VoiceLanguageCode) => {
    setLanguageState(nextLang);
    saveVoiceLanguage(nextLang);
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStatus("error");
      setStatusMessage("Voice input works in Chrome and Edge.");
      return;
    }

    // Prevent multiple simultaneous recognition instances
    if (recognitionRef.current) {
      return;
    }

    if (getCurrentTextRef.current().length >= maxLength) {
      setStatus("error");
      setStatusMessage(
        `Character limit of ${maxLength.toLocaleString()} reached. Shorten your request before dictating.`
      );
      return;
    }

    cancelledRef.current = false;
    committedIndicesRef.current = new Set();
    pendingFinalsRef.current = [];
    setInterimPreview("");
    setHasError(false);
    setStatusMessage("Listening… speak your project request.");

    let recognition: SpeechRecognitionInstanceLike;
    try {
      recognition = new Ctor();
    } catch {
      setStatus("error");
      setStatusMessage(
        "Speech recognition could not start in this browser. You can continue typing normally."
      );
      return;
    }

    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;

    recognition.onresult = (event) => {
      if (cancelledRef.current || !mountedRef.current) return;

      const finalCandidates: Array<{ resultIndex: number; transcript: string }> =
        [];
      const interimParts: string[] = [];

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res?.[0]?.transcript ?? "";
        if (!transcript) continue;

        if (res.isFinal) {
          finalCandidates.push({ resultIndex: i, transcript });
        } else {
          interimParts.push(transcript.trim());
        }
      }

      if (finalCandidates.length > 0) {
        const { freshTranscripts, nextCommittedIndices } = dedupeFinalResults(
          finalCandidates,
          committedIndicesRef.current
        );
        committedIndicesRef.current = nextCommittedIndices;
        if (freshTranscripts.length > 0) {
          pendingFinalsRef.current.push(...freshTranscripts);

          // Check projected character cap early so we stop recognition cleanly
          const projected = appendTranscriptWithLimit(
            getCurrentTextRef.current(),
            pendingFinalsRef.current.join(" "),
            maxLength
          );
          if (projected.limitReached && projected.truncated) {
            flushPendingFinals();
            try {
              recognition.stop();
            } catch {
              // Ignore stop errors
            }
            return;
          }
        }
      }

      setInterimPreview(interimParts.join(" ").trim());
    };

    recognition.onerror = (event) => {
      if (cancelledRef.current || !mountedRef.current) return;
      if (event.error === "aborted") {
        setStatus("idle");
        setInterimPreview("");
        return;
      }
      console.warn("[SpecTwin voice] SpeechRecognition error:", event.error);
      setHasError(true);
      setStatus("idle");
      setStatusMessage(mapRecognitionError(event.error));
      setInterimPreview("");
    };

    recognition.onend = () => {
      const wasCancelled = cancelledRef.current;
      const hitLimit = !wasCancelled ? flushPendingFinals() : false;
      cleanupInstance();

      if (!mountedRef.current) return;
      setInterimPreview("");

      if (wasCancelled) {
        setStatus("idle");
        return;
      }

      // Always return to idle so the mic button is immediately usable again
      // (statusMessage remains visible to explain any error).
      setStatus("idle");
      if (!hitLimit) {
        setStatusMessage((prev) =>
          prev === "Listening… speak your project request."
            ? "Dictation added to request. Review and click Analyse Request."
            : prev
        );
      }
    };

    recognitionRef.current = recognition;
    setStatus("listening");

    try {
      recognition.start();
    } catch {
      cleanupInstance();
      setStatus("error");
      setStatusMessage(
        "Speech recognition could not start. Check microphone permissions and try again."
      );
    }
  }, [cleanupInstance, flushPendingFinals, language, maxLength]);

  const toggleListening = useCallback(() => {
    if (status === "listening") {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, status, stopListening]);

  return {
    isSupported,
    language,
    setLanguage,
    status,
    hasError,
    interimPreview,
    statusMessage,
    toggleListening,
    stopListening,
    cancelListening,
  };
}

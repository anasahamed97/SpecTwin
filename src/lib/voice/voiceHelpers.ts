import { ClarificationQuestion, PriorityLevel } from "@/lib/schemas/analysis";

export type VoiceLanguageCode = "en-IN" | "en-US" | "hi-IN";

export const DEFAULT_VOICE_LANGUAGE: VoiceLanguageCode = "en-IN";
export const VOICE_LANGUAGE_STORAGE_KEY = "spectwin.voiceLanguage.v1";

export const VOICE_LANGUAGE_OPTIONS: ReadonlyArray<{
  code: VoiceLanguageCode;
  label: string;
}> = [
  { code: "en-IN", label: "English (India)" },
  { code: "en-US", label: "English (US)" },
  { code: "hi-IN", label: "Hindi" },
];

const VALID_LANGUAGE_CODES = new Set<string>(
  VOICE_LANGUAGE_OPTIONS.map((item) => item.code)
);

export function isValidVoiceLanguage(
  value: unknown
): value is VoiceLanguageCode {
  return typeof value === "string" && VALID_LANGUAGE_CODES.has(value);
}

export function loadVoiceLanguage(): VoiceLanguageCode {
  if (typeof window === "undefined") return DEFAULT_VOICE_LANGUAGE;
  try {
    const saved = window.localStorage.getItem(VOICE_LANGUAGE_STORAGE_KEY);
    return isValidVoiceLanguage(saved) ? saved : DEFAULT_VOICE_LANGUAGE;
  } catch {
    return DEFAULT_VOICE_LANGUAGE;
  }
}

export function saveVoiceLanguage(language: VoiceLanguageCode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VOICE_LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

export interface RecognitionFinalResultItem {
  resultIndex: number;
  transcript: string;
}

/**
 * Deduplicates final speech recognition results by resultIndex so browsers
 * that re-emit already-committed results (e.g. Android Chrome continuous mode)
 * never append the same final segment twice.
 */
export function dedupeFinalResults(
  items: RecognitionFinalResultItem[],
  committedIndices: Set<number>
): {
  freshTranscripts: string[];
  nextCommittedIndices: Set<number>;
} {
  const nextCommittedIndices = new Set(committedIndices);
  const freshTranscripts: string[] = [];

  for (const item of items) {
    if (nextCommittedIndices.has(item.resultIndex)) {
      continue;
    }
    const cleaned = item.transcript.trim();
    nextCommittedIndices.add(item.resultIndex);
    if (cleaned.length > 0) {
      freshTranscripts.push(cleaned);
    }
  }

  return { freshTranscripts, nextCommittedIndices };
}

function capitalizeFirstLetter(text: string): string {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface AppendTranscriptResult {
  nextText: string;
  appended: string;
  truncated: boolean;
  limitReached: boolean;
}

/**
 * Appends a finalized speech transcript to existing textarea content while:
 * - Never modifying or truncating existing user text.
 * - Adding clean spacing and capitalizing the first letter of the transcript.
 * - Cutting at the last whole word if the combined length would exceed maxLength.
 */
export function appendTranscriptWithLimit(
  existingText: string,
  rawTranscript: string,
  maxLength: number = 5000
): AppendTranscriptResult {
  const cleaned = rawTranscript.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return {
      nextText: existingText,
      appended: "",
      truncated: false,
      limitReached: existingText.length >= maxLength,
    };
  }

  if (existingText.length >= maxLength) {
    return {
      nextText: existingText,
      appended: "",
      truncated: true,
      limitReached: true,
    };
  }

  const needsSpace =
    existingText.length > 0 && !/\s$/.test(existingText);
  const separator = needsSpace ? " " : "";
  const formatted = capitalizeFirstLetter(cleaned);

  const available = maxLength - existingText.length - separator.length;
  if (available <= 0) {
    return {
      nextText: existingText,
      appended: "",
      truncated: true,
      limitReached: true,
    };
  }

  if (formatted.length <= available) {
    return {
      nextText: existingText + separator + formatted,
      appended: formatted,
      truncated: false,
      limitReached: existingText.length + separator.length + formatted.length >= maxLength,
    };
  }

  // Cut at the last whole word that fits within available space
  const slice = formatted.slice(0, available);
  let cutIndex = slice.length;
  if (
    available < formatted.length &&
    !/\s/.test(formatted[available])
  ) {
    const lastSpace = slice.lastIndexOf(" ");
    if (lastSpace > 0) {
      cutIndex = lastSpace;
    } else {
      // Single word longer than remaining capacity: do not append a broken fragment
      return {
        nextText: existingText,
        appended: "",
        truncated: true,
        limitReached: true,
      };
    }
  }

  const fitting = slice.slice(0, cutIndex).trimEnd();
  if (!fitting) {
    return {
      nextText: existingText,
      appended: "",
      truncated: true,
      limitReached: true,
    };
  }

  return {
    nextText: existingText + separator + fitting,
    appended: fitting,
    truncated: true,
    limitReached: true,
  };
}

export function isBraveBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return Boolean((navigator as { brave?: unknown }).brave);
}

/**
 * Converts Web Speech API error codes into plain-language messages.
 */
export function mapRecognitionError(
  errorCode: string,
  options: { isBrave?: boolean } = {}
): string {
  const isBrave = options.isBrave ?? isBraveBrowser();

  switch (errorCode) {
    case "network":
    case "service-not-allowed": {
      const base =
        "Voice input needs your browser's speech service, which isn't reachable right now. This can happen in Brave, on some VPNs or work networks, or when online speech recognition is turned off. You can still type or paste your request.";
      return isBrave
        ? `${base} Brave blocks browser speech recognition. Try Chrome or Edge.`
        : base;
    }
    case "not-allowed":
      return "Microphone permission was denied. Allow microphone access in your browser settings and try again.";
    case "audio-capture":
      return "No microphone was detected. Connect a microphone and try again.";
    case "no-speech":
      return "No speech was detected. Click the microphone and try speaking again.";
    case "aborted":
      return "Voice input was stopped.";
    case "language-not-supported":
      return "The selected dictation language is not supported by this browser.";
    default:
      return "Speech recognition is unavailable or was interrupted. You can continue typing normally.";
  }
}

function unescapeMarkdown(text: string): string {
  return text.replace(/\\([\\`*_[\]<>#])/g, "$1");
}

function convertMarkdownTableLine(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) {
    return null;
  }

  // Skip separator rows like | --- | --- |
  if (/^\|[\s:|-]+\|$/.test(trimmed)) {
    return "";
  }

  const cells = trimmed
    .slice(1, -1)
    .split("|")
    .map((cell) => unescapeMarkdown(cell.trim()))
    .filter((cell) => cell.length > 0);

  if (cells.length === 0) return "";
  return `${cells.join(", ")}.`;
}

/**
 * Converts a Markdown project brief into natural spoken text with no raw
 * Markdown symbols, escape sequences, code fences, or table separators.
 */
export function markdownToSpeechText(markdown: string): string {
  if (!markdown || !markdown.trim()) return "";

  const lines = markdown.split(/\r?\n/);
  const spokenLines: string[] = [];
  let inCodeFence = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (/^```/.test(trimmed)) {
      inCodeFence = !inCodeFence;
      continue;
    }

    if (inCodeFence || !trimmed) {
      continue;
    }

    // Horizontal rules
    if (/^[-*_]{3,}$/.test(trimmed)) {
      continue;
    }

    // Table rows
    const tableSpoken = convertMarkdownTableLine(trimmed);
    if (tableSpoken !== null) {
      if (tableSpoken) spokenLines.push(tableSpoken);
      continue;
    }

    let line = trimmed;

    // Headings -> natural spoken pause punctuation
    const headingMatch = line.match(/^#{1,6}\s+(.*)$/);
    if (headingMatch) {
      line = headingMatch[1].trim();
      line = unescapeMarkdown(line)
        .replace(/[*_`~]+/g, "")
        .trim();
      if (line && !/[.!?]$/.test(line)) {
        line = `${line}.`;
      }
      if (line) spokenLines.push(line);
      continue;
    }

    // Checkboxes & list markers
    line = line
      .replace(/^[-*+]\s+\[[xX]\]\s+/, "Completed: ")
      .replace(/^[-*+]\s+\[\s\]\s+/, "Pending: ")
      .replace(/^[-*+]\s+/, "")
      .replace(/^\d+\.\s+/, "")
      .replace(/^>\s+/, "");

    // Links: [label](url) -> label
    line = line.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

    // Unescape escaped Markdown punctuation and remove formatting markers
    line = unescapeMarkdown(line)
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/__([^_]+)__/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/(^|\s)_([^_]+)_(?=\s|[.,;:!?]|$)/g, "$1$2")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/[|*_`~]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (line) {
      if (!/[.!?:;]$/.test(line)) {
        line = `${line}.`;
      }
      spokenLines.push(line);
    }
  }

  return spokenLines.join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Splits long text into ordered sentence-based chunks to avoid browser
 * speechSynthesis cutting off long utterances (notably in Chrome).
 */
export function chunkTextIntoSentences(
  text: string,
  maxChunkLength: number = 220
): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const rawSentences = normalized
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const chunks: string[] = [];

  for (const sentence of rawSentences) {
    if (sentence.length <= maxChunkLength) {
      chunks.push(sentence);
      continue;
    }

    // Split overly long sentence on word boundaries without losing words
    const words = sentence.split(" ");
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChunkLength) {
        current = `${current} ${word}`;
      } else {
        chunks.push(current);
        current = word;
      }
    }
    if (current) {
      chunks.push(current);
    }
  }

  return chunks;
}

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

/**
 * Orders currently displayed client questions by priority (High, Medium, Low)
 * and prepares clean spoken chunks without irrelevant UI labels/metadata.
 */
export function buildQuestionsSpeechChunks(
  questions: ClarificationQuestion[]
): string[] {
  if (questions.length === 0) return [];

  const sorted = [...questions].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );

  const chunks: string[] = [];
  for (const item of sorted) {
    const clean = item.question.replace(/\s+/g, " ").trim();
    if (!clean) continue;
    const withEnding = /[.!?।]$/.test(clean) ? clean : `${clean}.`;
    chunks.push(...chunkTextIntoSentences(withEnding));
  }

  return chunks;
}

/**
 * Detects whether the text to be spoken is predominantly Hindi (Devanagari)
 * or English/Latin.
 */
export function detectSpeechTextLanguage(text: string): "hi" | "en" {
  const devanagariMatches = text.match(/[\u0900-\u097F]/g) ?? [];
  const latinMatches = text.match(/[A-Za-z]/g) ?? [];
  if (devanagariMatches.length > 0 && devanagariMatches.length >= latinMatches.length) {
    return "hi";
  }
  return "en";
}

export interface SpeechVoiceLike {
  name: string;
  lang: string;
}

/**
 * Chooses a speechSynthesis voice based on the language of the text being read
 * (NOT the dictation language):
 * - English text: en-IN -> en-US -> any en-* -> null (browser default).
 *   Never returns a Hindi voice for English text.
 * - Hindi text: hi-IN -> any hi-* -> null (browser default).
 */
export function selectPreferredVoice<T extends SpeechVoiceLike>(
  voices: T[],
  text: string
): T | null {
  if (voices.length === 0) return null;

  const targetLang = detectSpeechTextLanguage(text);
  const norm = (lang: string) => lang.toLowerCase().replace("_", "-");

  if (targetLang === "hi") {
    return (
      voices.find((v) => norm(v.lang) === "hi-in") ??
      voices.find((v) => norm(v.lang).startsWith("hi")) ??
      null
    );
  }

  return (
    voices.find((v) => norm(v.lang) === "en-in") ??
    voices.find((v) => norm(v.lang) === "en-us") ??
    voices.find((v) => norm(v.lang).startsWith("en")) ??
    null
  );
}

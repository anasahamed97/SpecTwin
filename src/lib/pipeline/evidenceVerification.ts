export interface EvidenceMatchResult {
  verified: boolean;
  snappedQuote: string;
}

interface NormalizedWithMap {
  normalized: string;
  /** For each index in `normalized`, the [start, end) range in the original string. */
  ranges: Array<[number, number]>;
}

const UNICODE_SINGLE_QUOTES = /[\u2018\u2019\u201A\u201B]/;
const UNICODE_DOUBLE_QUOTES = /[\u201C\u201D\u201E\u201F]/;
const UNICODE_DASHES = /[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/;
const TRAILING_PUNCTUATION = /[.,;:!?'"`)\]]+$/;

/**
 * Normalizes text for evidence comparison while preserving a character-level
 * index map back to the original string so matches can snap to verbatim spans.
 */
export function normalizeWithIndexMap(text: string): NormalizedWithMap {
  const chars: string[] = [];
  const ranges: Array<[number, number]> = [];

  let i = 0;
  let atLineStart = true;

  while (i < text.length) {
    // Strip leading list bullets / numbering at line start (e.g., "- ", "* ", "• ", "1. ", "2) ")
    if (atLineStart) {
      const rest = text.slice(i);
      const bulletMatch = rest.match(/^[ \t]*(?:[-*•]+|\d+[.)])[ \t]+/);
      if (bulletMatch) {
        i += bulletMatch[0].length;
        atLineStart = false;
        continue;
      }
      atLineStart = false;
    }

    const ch = text[i];

    if (ch === "\n" || ch === "\r") {
      atLineStart = true;
      if (chars.length > 0 && chars[chars.length - 1] !== " ") {
        chars.push(" ");
        ranges.push([i, i + 1]);
      } else if (chars.length > 0) {
        ranges[ranges.length - 1][1] = i + 1;
      }
      i += 1;
      continue;
    }

    if (/\s/.test(ch)) {
      if (chars.length > 0 && chars[chars.length - 1] !== " ") {
        chars.push(" ");
        ranges.push([i, i + 1]);
      } else if (chars.length > 0) {
        ranges[ranges.length - 1][1] = i + 1;
      }
      i += 1;
      continue;
    }

    let mapped = ch.toLowerCase();
    if (UNICODE_SINGLE_QUOTES.test(ch)) mapped = "'";
    else if (UNICODE_DOUBLE_QUOTES.test(ch)) mapped = '"';
    else if (UNICODE_DASHES.test(ch)) mapped = "-";

    chars.push(mapped);
    ranges.push([i, i + 1]);
    i += 1;
  }

  // Trim trailing whitespace
  while (chars.length > 0 && chars[chars.length - 1] === " ") {
    chars.pop();
    ranges.pop();
  }

  return {
    normalized: chars.join(""),
    ranges,
  };
}

function stripTrailingPunctuation(normQuote: string): string {
  return normQuote.replace(TRAILING_PUNCTUATION, "").trim();
}

function findNormalizedSpan(
  sourceMap: NormalizedWithMap,
  rawCandidate: string
): string | null {
  const candidateMap = normalizeWithIndexMap(rawCandidate);
  const candidateNorm = stripTrailingPunctuation(candidateMap.normalized);

  if (candidateNorm.length < 3) {
    return null;
  }

  const idx = sourceMap.normalized.indexOf(candidateNorm);
  if (idx === -1) {
    return null;
  }

  const startOrig = sourceMap.ranges[idx][0];
  const endOrig = sourceMap.ranges[idx + candidateNorm.length - 1][1];
  return { startOrig, endOrig } as never;
}

function findVerbatimMatch(
  originalRequest: string,
  sourceMap: NormalizedWithMap,
  rawCandidate: string
): string | null {
  const candidateMap = normalizeWithIndexMap(rawCandidate);
  const candidateNorm = stripTrailingPunctuation(candidateMap.normalized);

  if (candidateNorm.length < 3) {
    return null;
  }

  // Try exact boundary match first, then substring match
  const idx = sourceMap.normalized.indexOf(candidateNorm);
  if (idx === -1) {
    return null;
  }

  const startOrig = sourceMap.ranges[idx][0];
  let endOrig = sourceMap.ranges[idx + candidateNorm.length - 1][1];

  // Include a single trailing sentence punctuation mark if it immediately follows in originalRequest
  if (
    endOrig < originalRequest.length &&
    /[.!?]/.test(originalRequest[endOrig]) &&
    /[.!?]$/.test(rawCandidate.trim())
  ) {
    endOrig += 1;
  }

  const snapped = originalRequest.slice(startOrig, endOrig).trim();
  return snapped.length >= 3 ? snapped : null;
}

// Keep unused helper reference out so TypeScript stays clean
void findNormalizedSpan;

function splitCandidateSpans(rawQuote: string): string[] {
  // 1. Split on ellipses ("..." or "…")
  if (/\.\.\.|…/.test(rawQuote)) {
    return rawQuote
      .split(/\s*(?:\.\.\.|…)\s*/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
  }

  // 2. Split on sentence boundaries when multiple sentences are combined
  const sentenceParts = rawQuote
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  return sentenceParts;
}

/**
 * Verifies a model-produced sourceQuote against originalRequest:
 * 1. Normalizes Unicode quotes/dashes, whitespace, line breaks, list bullets, case, trailing punctuation.
 * 2. Snaps matched quotes to the exact verbatim substring in originalRequest.
 * 3. Splits quotes containing ellipses or multiple sentences and verifies each span independently.
 */
export function verifyAndSnapEvidence(
  sourceQuote: string,
  originalRequest: string
): EvidenceMatchResult {
  const trimmed = sourceQuote.trim();
  if (!trimmed) {
    return { verified: false, snappedQuote: "" };
  }

  const sourceMap = normalizeWithIndexMap(originalRequest);

  // Attempt direct match first
  const directSnap = findVerbatimMatch(originalRequest, sourceMap, trimmed);
  if (directSnap) {
    return { verified: true, snappedQuote: directSnap };
  }

  // Attempt split-quote handling (ellipses or multi-sentence quotes)
  const parts = splitCandidateSpans(trimmed);
  if (parts.length > 1) {
    const snappedParts: string[] = [];
    for (const part of parts) {
      const partSnap = findVerbatimMatch(originalRequest, sourceMap, part);
      if (!partSnap) {
        return { verified: false, snappedQuote: trimmed };
      }
      snappedParts.push(partSnap);
    }

    return {
      verified: true,
      snappedQuote: snappedParts.join(" ... "),
    };
  }

  return { verified: false, snappedQuote: trimmed };
}

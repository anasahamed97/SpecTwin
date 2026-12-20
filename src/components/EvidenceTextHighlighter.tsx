"use client";

import { useEffect, useRef } from "react";

interface EvidenceTextHighlighterProps {
  text: string;
  highlightQuote: string | null;
}

/**
 * Renders the original request text and highlights the exact verbatim span
 * when a requirement with a verified quote is hovered, focused, or selected.
 * Uses plain string search only; if no match is found, renders text unchanged.
 */
export function EvidenceTextHighlighter({
  text,
  highlightQuote,
}: EvidenceTextHighlighterProps) {
  const markRef = useRef<HTMLElement | null>(null);

  const trimmedQuote = highlightQuote?.trim() ?? "";
  const matchIndex =
    trimmedQuote.length > 0 ? text.indexOf(trimmedQuote) : -1;

  useEffect(() => {
    if (matchIndex !== -1 && markRef.current) {
      markRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [matchIndex, trimmedQuote]);

  if (matchIndex === -1) {
    return (
      <div
        data-testid="evidence-source-preview"
        className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-3 text-sm leading-relaxed text-[var(--text-secondary)]"
      >
        {text}
      </div>
    );
  }

  const before = text.slice(0, matchIndex);
  const match = text.slice(matchIndex, matchIndex + trimmedQuote.length);
  const after = text.slice(matchIndex + trimmedQuote.length);

  return (
    <div
      data-testid="evidence-source-preview"
      className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words rounded-[var(--radius-control)] border border-[var(--accent-border)] bg-[var(--bg-inset)] px-3.5 py-3 text-sm leading-relaxed text-[var(--text-secondary)] transition-colors duration-150"
    >
      {before}
      <mark
        ref={markRef}
        data-testid="evidence-highlight-mark"
        className="evidence-highlight"
      >
        {match}
      </mark>
      {after}
    </div>
  );
}

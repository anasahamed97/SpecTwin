import { describe, expect, it } from "vitest";
import { ClarificationQuestion } from "@/lib/schemas/analysis";
import {
  appendTranscriptWithLimit,
  buildQuestionsSpeechChunks,
  chunkTextIntoSentences,
  dedupeFinalResults,
  detectSpeechTextLanguage,
  mapRecognitionError,
  markdownToSpeechText,
  selectPreferredVoice,
} from "./voiceHelpers";

describe("dedupeFinalResults", () => {
  it("commits each resultIndex only once (prevents Android Chrome duplicates)", () => {
    const first = dedupeFinalResults(
      [
        { resultIndex: 0, transcript: "Build an e-commerce app" },
        { resultIndex: 1, transcript: "with secure payments" },
      ],
      new Set()
    );
    expect(first.freshTranscripts).toEqual([
      "Build an e-commerce app",
      "with secure payments",
    ]);

    const second = dedupeFinalResults(
      [
        { resultIndex: 0, transcript: "Build an e-commerce app" },
        { resultIndex: 1, transcript: "with secure payments" },
        { resultIndex: 2, transcript: "and order tracking" },
      ],
      first.nextCommittedIndices
    );
    expect(second.freshTranscripts).toEqual(["and order tracking"]);
  });
});

describe("appendTranscriptWithLimit", () => {
  it("appends to empty textarea with capitalization", () => {
    const res = appendTranscriptWithLimit("", "build a fast website", 5000);
    expect(res).toEqual({
      nextText: "Build a fast website",
      appended: "Build a fast website",
      truncated: false,
      limitReached: false,
    });
  });

  it("appends to existing text with spacing without altering existing text", () => {
    const res = appendTranscriptWithLimit(
      "existing draft.",
      "users can register",
      5000
    );
    expect(res.nextText).toBe("existing draft. Users can register");
    expect(res.truncated).toBe(false);
  });

  it("handles multiple sequential appends", () => {
    const r1 = appendTranscriptWithLimit("", "first sentence.", 5000);
    const r2 = appendTranscriptWithLimit(r1.nextText, "second sentence.", 5000);
    expect(r2.nextText).toBe("First sentence. Second sentence.");
  });

  it("cuts at the last whole word when exceeding 5000 chars and never truncates existing text", () => {
    const existing = "a".repeat(4988); // 12 chars left (1 space + 11 chars)
    const res = appendTranscriptWithLimit(existing, "one two three four", 5000);
    expect(res.nextText.startsWith(existing)).toBe(true);
    expect(res.nextText.length).toBeLessThanOrEqual(5000);
    expect(res.nextText).toBe(`${existing} One two`);
    expect(res.truncated).toBe(true);
    expect(res.limitReached).toBe(true);
  });

  it("does not append anything when already at limit", () => {
    const existing = "x".repeat(5000);
    const res = appendTranscriptWithLimit(existing, "more words", 5000);
    expect(res.nextText).toBe(existing);
    expect(res.appended).toBe("");
    expect(res.limitReached).toBe(true);
  });
});

describe("markdownToSpeechText", () => {
  it("strips Markdown headings, formatting, escapes, and code fences", () => {
    const md = [
      "# Project Brief: Shop",
      "",
      "## 1. Project Overview",
      "Use **fast** \\*secure\\* `checkout` via [Stripe](https://stripe.com).",
      "```json",
      '{"secret": "skip"}',
      "```",
      "- [x] **DEL-001**: User registration",
      "- [ ] **DEL-002**: Order tracking",
    ].join("\n");

    const spoken = markdownToSpeechText(md);
    expect(spoken).not.toContain("#");
    expect(spoken).not.toContain("```");
    expect(spoken).not.toContain("\\*");
    expect(spoken).not.toContain("https://stripe.com");
    expect(spoken).not.toContain('"secret"');
    expect(spoken).toContain("Project Brief: Shop.");
    expect(spoken).toContain("1. Project Overview.");
    expect(spoken).toContain("Use fast secure checkout via Stripe.");
    expect(spoken).toContain("Completed: DEL-001: User registration.");
    expect(spoken).toContain("Pending: DEL-002: Order tracking.");
  });

  it("converts Markdown tables into readable text", () => {
    const md = [
      "| Feature | Priority |",
      "| --- | --- |",
      "| Registration | High |",
      "| Tracking | Medium |",
    ].join("\n");

    const spoken = markdownToSpeechText(md);
    expect(spoken).not.toContain("|");
    expect(spoken).not.toContain("---");
    expect(spoken).toContain("Feature, Priority.");
    expect(spoken).toContain("Registration, High.");
    expect(spoken).toContain("Tracking, Medium.");
  });

  it("handles empty or whitespace input cleanly", () => {
    expect(markdownToSpeechText("")).toBe("");
    expect(markdownToSpeechText("   \n\n  ")).toBe("");
  });
});

describe("chunkTextIntoSentences", () => {
  it("splits text into ordered sentence chunks without losing or duplicating content", () => {
    const text = "First sentence. Second sentence! Third sentence?";
    const chunks = chunkTextIntoSentences(text, 220);
    expect(chunks).toEqual([
      "First sentence.",
      "Second sentence!",
      "Third sentence?",
    ]);
  });

  it("splits overly long sentences on word boundaries", () => {
    const longSentence = Array.from({ length: 40 }, (_, i) => `word${i}`).join(
      " "
    );
    const chunks = chunkTextIntoSentences(longSentence, 80);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 80)).toBe(true);
    expect(chunks.join(" ")).toBe(longSentence);
  });

  it("returns empty array for empty string", () => {
    expect(chunkTextIntoSentences("")).toEqual([]);
  });
});

describe("buildQuestionsSpeechChunks", () => {
  it("orders questions High -> Medium -> Low and omits metadata", () => {
    const questions: ClarificationQuestion[] = [
      {
        id: "Q-001",
        projectId: "p1",
        question: "Low priority question?",
        reason: "Ignored reason",
        relatedRequirementId: "REQ-001",
        priority: "Low",
      },
      {
        id: "Q-002",
        projectId: "p1",
        question: "High priority question?",
        reason: "Ignored reason",
        relatedRequirementId: "REQ-002",
        priority: "High",
      },
      {
        id: "Q-003",
        projectId: "p1",
        question: "Medium priority question?",
        reason: "Ignored reason",
        relatedRequirementId: "REQ-003",
        priority: "Medium",
      },
    ];

    const chunks = buildQuestionsSpeechChunks(questions);
    expect(chunks).toEqual([
      "High priority question?",
      "Medium priority question?",
      "Low priority question?",
    ]);
  });
});

describe("selectPreferredVoice", () => {
  const voices = [
    { name: "Hindi India", lang: "hi-IN" },
    { name: "US English", lang: "en-US" },
    { name: "India English", lang: "en-IN" },
    { name: "UK English", lang: "en-GB" },
  ];

  it("prefers en-IN then en-US then any English for English text and never picks Hindi", () => {
    expect(detectSpeechTextLanguage("Build a fast website")).toBe("en");
    expect(selectPreferredVoice(voices, "Build a fast website")?.lang).toBe(
      "en-IN"
    );
    expect(
      selectPreferredVoice(
        voices.filter((v) => v.lang !== "en-IN"),
        "Build a fast website"
      )?.lang
    ).toBe("en-US");
    expect(
      selectPreferredVoice(
        [{ name: "Hindi India", lang: "hi-IN" }],
        "Build a fast website"
      )
    ).toBeNull();
  });

  it("prefers hi-IN for Hindi text", () => {
    const hindiText = "एक आधुनिक ऑनलाइन शॉपिंग वेबसाइट बनाएं";
    expect(detectSpeechTextLanguage(hindiText)).toBe("hi");
    expect(selectPreferredVoice(voices, hindiText)?.lang).toBe("hi-IN");
  });
});

describe("mapRecognitionError", () => {
  it("returns friendly network/service-not-allowed message without raw codes", () => {
    const networkMsg = mapRecognitionError("network", { isBrave: false });
    const serviceMsg = mapRecognitionError("service-not-allowed", {
      isBrave: false,
    });
    expect(networkMsg).toContain(
      "Voice input needs your browser's speech service, which isn't reachable right now."
    );
    expect(networkMsg).not.toContain("Brave blocks browser speech recognition");
    expect(serviceMsg).toBe(networkMsg);
  });

  it("adds Brave-specific guidance when running in Brave", () => {
    const msg = mapRecognitionError("network", { isBrave: true });
    expect(msg).toContain(
      "Brave blocks browser speech recognition. Try Chrome or Edge."
    );
  });
});

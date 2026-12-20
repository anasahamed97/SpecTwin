import { describe, expect, it } from "vitest";
import { getDemoAnalysisResult } from "@/lib/demo/demoAnalysis";
import { AnalysisResult } from "@/lib/schemas/analysis";
import {
  buildAmbiguitiesSpeechChunks,
  buildClientQuestionsEmail,
  buildDeliverablesSpeechChunks,
  buildMissingDecisionsSpeechChunks,
  buildOverviewSpeechChunks,
  buildPlainEnglishSummary,
  buildRequirementsSpeechChunks,
} from "./overviewBuilders";

function makeMinimalAnalysis(
  overrides: Partial<AnalysisResult> = {}
): AnalysisResult {
  return {
    project: {
      id: "p1",
      name: "Test Project",
      originalRequest: "Build a simple website.",
      createdAt: "2026-12-20T00:00:00.000Z",
      updatedAt: "2026-12-20T00:00:00.000Z",
    },
    requirements: [],
    missingDecisions: [],
    ambiguities: [],
    contradictions: [],
    deliverables: [],
    clarificationQuestions: [],
    brief: {
      overview: "",
      objectives: [],
      technicalConstraints: [],
      assumptionsRequiringApproval: [],
    },
    ...overrides,
  };
}

describe("buildPlainEnglishSummary", () => {
  it("handles zero requirements", () => {
    expect(buildPlainEnglishSummary(makeMinimalAnalysis())).toContain(
      "No requirements were extracted yet."
    );
  });

  it("handles single requirement and all-clear case", () => {
    const summary = buildPlainEnglishSummary(
      makeMinimalAnalysis({
        requirements: [
          {
            id: "REQ-001",
            projectId: "p1",
            description: "Show contact email",
            sourceQuote: "contact email",
            classification: "CONFIRMED",
            category: "Functional",
            explanation: "Clear.",
            confidence: "High",
            status: "Pending",
            evidenceVerified: true,
          },
        ],
      })
    );
    expect(summary).toBe(
      "We found 1 requirement: 1 is clear. Everything looks clear and ready to edit or copy as a project brief."
    );
  });

  it("handles multiple counts, missing decisions, and high-priority questions", () => {
    const demo = getDemoAnalysisResult();
    const summary = buildPlainEnglishSummary(demo);
    expect(summary).toContain("We found 9 requirements: 4 are clear, 5 need clarification.");
    expect(summary).toContain("decisions are still missing.");
    expect(summary).toContain("high-priority");
  });
});

describe("buildClientQuestionsEmail", () => {
  it("builds a polite, priority-sorted email containing current questions", () => {
    const demo = getDemoAnalysisResult();
    demo.clarificationQuestions[0] = {
      ...demo.clarificationQuestions[0],
      question: "Custom edited gateway question?",
    };

    const email = buildClientQuestionsEmail(demo);
    expect(email).toContain("Subject: Quick clarification questions");
    expect(email).toContain("1. [High Priority] Custom edited gateway question?");
    expect(email).toContain("Best regards,");
  });

  it("handles empty questions list politely", () => {
    const email = buildClientQuestionsEmail(makeMinimalAnalysis());
    expect(email).toContain("do not have any open clarification questions");
  });
});

describe("speech chunk builders", () => {
  it("builds overview speech script with summary, next steps, and top questions", () => {
    const chunks = buildOverviewSpeechChunks(getDemoAnalysisResult());
    const joined = chunks.join(" ");
    expect(joined).toContain("We found 9 requirements");
    expect(joined).toContain("Next steps.");
    expect(joined).toContain("Top");
  });

  it("builds per-panel speech chunks cleanly and omits UI labels", () => {
    const demo = getDemoAnalysisResult();
    expect(buildRequirementsSpeechChunks(demo.requirements).join(" ")).toContain(
      "Confirmed:"
    );
    expect(buildAmbiguitiesSpeechChunks(demo.ambiguities).join(" ")).toContain(
      "Why it is vague:"
    );
    expect(
      buildMissingDecisionsSpeechChunks(demo.missingDecisions).join(" ")
    ).toContain("priority:");
    expect(buildDeliverablesSpeechChunks(demo.deliverables).join(" ")).toContain(
      "Explicit:"
    );
    expect(buildDeliverablesSpeechChunks(demo.deliverables).join(" ")).toContain(
      "Suggested, not approved:"
    );
    expect(buildRequirementsSpeechChunks([])).toEqual([]);
  });
});

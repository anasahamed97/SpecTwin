import { describe, expect, it } from "vitest";
import { getDemoAnalysisResult } from "@/lib/demo/demoAnalysis";
import { AnalysisResultSchema } from "@/lib/schemas/analysis";
import {
  detectMissingVagueKeywords,
  normalizeForEvidence,
  processAnalysisPayload,
  verifySourceQuote,
} from "./processAnalysis";

describe("evidence verification", () => {
  it("normalizes whitespace, case, and punctuation", () => {
    expect(normalizeForEvidence("  Users,   should—REGISTER! ")).toBe(
      "users should register"
    );
  });

  it("verifies valid quotes even with minor casing/punctuation differences", () => {
    const request =
      "Users should be able to register, browse products, and track orders.";
    expect(verifySourceQuote("users should be able to register", request)).toBe(
      true
    );
  });

  it("flags fabricated or empty quotes as unverified", () => {
    const request = "Users should be able to register.";
    expect(verifySourceQuote("Support OAuth2 SSO login", request)).toBe(false);
    expect(verifySourceQuote("", request)).toBe(false);
  });
});

describe("detectMissingVagueKeywords", () => {
  it("adds vague keywords present in request that LLM missed", () => {
    const additions = detectMissingVagueKeywords(
      "The website should be fast and scalable.",
      []
    );
    const phrases = additions.map((a) => a.phrase);
    expect(phrases).toContain("fast");
    expect(phrases).toContain("scalable");
  });

  it("does not duplicate vague keywords already captured", () => {
    const additions = detectMissingVagueKeywords(
      "The website should be fast.",
      [
        {
          id: "AMB-001",
          phrase: "fast",
          reason: "No target.",
          informationNeeded: "Latency.",
          suggestedClarification: "Target ms?",
          relatedRequirementId: null,
        },
      ]
    );
    expect(additions).toHaveLength(0);
  });
});

describe("processAnalysisPayload", () => {
  it("assigns deterministic IDs, verifies quotes, and sorts questions by priority", () => {
    const result = processAnalysisPayload({
      projectId: "proj-1",
      projectName: "Shop",
      originalRequest:
        "Build a fast online store. Users can register and buy items.",
      payload: {
        overview: "Online store.",
        objectives: ["Sell online"],
        requirements: [
          {
            description: "Users can register",
            sourceQuote: "Users can register",
            classification: "CONFIRMED",
            category: "Functional",
            explanation: "Stated.",
            confidence: "High",
          },
          {
            description: "Hallucinated requirement",
            sourceQuote: "Must support blockchain NFTs",
            classification: "CONFIRMED",
            category: "Technical",
            explanation: "Not in text.",
            confidence: "Low",
          },
          {
            description: "Payment gateway choice",
            sourceQuote: "",
            classification: "MISSING",
            category: "Technical",
            explanation: "Not specified.",
            confidence: "High",
          },
        ],
        ambiguities: [],
        contradictions: [],
        missingDecisions: [
          {
            description: "Choose payment gateway",
            relatedRequirementIndex: 2,
            priority: "High",
          },
        ],
        clarificationQuestions: [
          {
            question: "Low priority question?",
            reason: "Nice to know.",
            relatedRequirementIndex: 0,
            priority: "Low",
          },
          {
            question: "High priority question?",
            reason: "Blocks build.",
            relatedRequirementIndex: 2,
            priority: "High",
          },
        ],
        deliverables: [
          {
            description: "User registration flow",
            sourceType: "Explicit",
          },
        ],
        technicalConstraints: [],
        assumptionsRequiringApproval: [],
      },
    });

    expect(result.requirements[0].id).toBe("REQ-001");
    expect(result.requirements[0].evidenceVerified).toBe(true);
    expect(result.requirements[1].evidenceVerified).toBe(false);
    expect(result.requirements[2].evidenceVerified).toBe(false);
    expect(result.clarificationQuestions[0].priority).toBe("High");
    expect(result.clarificationQuestions[1].priority).toBe("Low");
    expect(result.ambiguities.some((a) => a.phrase === "fast")).toBe(true);
    expect(AnalysisResultSchema.safeParse(result).success).toBe(true);
  });

  it("produces a schema-valid demo analysis", () => {
    const demo = getDemoAnalysisResult();
    expect(AnalysisResultSchema.safeParse(demo).success).toBe(true);
    expect(demo.requirements.every((r) => r.evidenceVerified)).toBe(true);
  });

  it("surfaces payment gateway, currencies, and refund policy for payment requests and caps at 8", () => {
    const result = processAnalysisPayload({
      projectId: "proj-pay",
      projectName: "Store",
      originalRequest:
        "Users can purchase items with secure payments. Make it fast and mobile-friendly and deliver ASAP.",
      payload: {
        overview: "Store",
        objectives: [],
        requirements: [
          {
            description: "Payments must be secure",
            sourceQuote: "secure payments",
            classification: "UNCLEAR",
            category: "Security",
            explanation: "No standard.",
            confidence: "High",
          },
        ],
        ambiguities: [],
        contradictions: [],
        missingDecisions: [],
        clarificationQuestions: [],
        deliverables: [],
        technicalConstraints: [],
        assumptionsRequiringApproval: [],
      },
    });

    const combined = result.missingDecisions
      .map((d) => d.description.toLowerCase())
      .join(" | ");
    expect(combined).toContain("payment gateway");
    expect(combined).toContain("currencies");
    expect(combined).toContain("refund");
    expect(result.missingDecisions.length).toBeLessThanOrEqual(8);
  });
});

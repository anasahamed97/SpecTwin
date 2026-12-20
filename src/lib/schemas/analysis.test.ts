import { describe, expect, it } from "vitest";
import {
  AnalyseRequestSchema,
  LLMAnalysisPayloadSchema,
  MAX_REQUEST_LENGTH,
  MIN_REQUEST_LENGTH,
} from "./analysis";

describe("AnalyseRequestSchema", () => {
  it("accepts a valid request and defaults projectName", () => {
    const result = AnalyseRequestSchema.safeParse({
      originalRequest:
        "Build a modern online shopping website with user registration and order tracking.",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.projectName).toBe("Untitled Project");
    }
  });

  it(`rejects requests shorter than ${MIN_REQUEST_LENGTH} characters`, () => {
    const result = AnalyseRequestSchema.safeParse({
      projectName: "Short",
      originalRequest: "Too short",
    });

    expect(result.success).toBe(false);
  });

  it(`rejects requests longer than ${MAX_REQUEST_LENGTH} characters`, () => {
    const result = AnalyseRequestSchema.safeParse({
      projectName: "Too Long",
      originalRequest: "a".repeat(MAX_REQUEST_LENGTH + 1),
    });

    expect(result.success).toBe(false);
  });
});

describe("LLMAnalysisPayloadSchema", () => {
  it("validates a structured LLM payload", () => {
    const result = LLMAnalysisPayloadSchema.safeParse({
      overview: "An online shopping website with user accounts and payments.",
      objectives: ["Enable online purchases"],
      requirements: [
        {
          description: "Users can register accounts",
          sourceQuote: "Users should be able to register",
          classification: "CONFIRMED",
          category: "Functional",
          explanation: "Explicitly stated in the request.",
          confidence: "High",
        },
      ],
      ambiguities: [
        {
          phrase: "modern",
          reason: "Subjective design term without visual criteria.",
          informationNeeded: "Brand guidelines or reference examples.",
          suggestedClarification: "Share 2-3 reference websites.",
          relatedRequirementIndex: 0,
        },
      ],
      contradictions: [],
      missingDecisions: [
        {
          description: "Which payment gateway should be integrated?",
          relatedRequirementIndex: 0,
          priority: "High",
        },
      ],
      clarificationQuestions: [
        {
          question: "Which payment gateway and currencies must be supported?",
          reason: "Required to scope payment integration.",
          relatedRequirementIndex: 0,
          priority: "High",
        },
      ],
      deliverables: [
        {
          description: "User registration and authentication flow",
          sourceType: "Explicit",
        },
      ],
      technicalConstraints: [],
      assumptionsRequiringApproval: [],
    });

    expect(result.success).toBe(true);
  });

  it("rejects payloads with empty requirements", () => {
    const result = LLMAnalysisPayloadSchema.safeParse({
      overview: "Summary",
      requirements: [],
    });

    expect(result.success).toBe(false);
  });
});

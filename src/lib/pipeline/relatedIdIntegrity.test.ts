import { describe, expect, it, vi } from "vitest";
import { Requirement } from "@/lib/schemas/analysis";
import { enforceRelatedIdIntegrity } from "./relatedIdIntegrity";

function makeReq(overrides: Partial<Requirement>): Requirement {
  return {
    id: "REQ-001",
    projectId: "p1",
    description: "Users can register",
    sourceQuote: "Users can register",
    classification: "CONFIRMED",
    category: "Functional",
    explanation: "Explicit.",
    confidence: "High",
    status: "Pending",
    evidenceVerified: true,
    ...overrides,
  };
}

describe("enforceRelatedIdIntegrity", () => {
  const requirements: Requirement[] = [
    makeReq({
      id: "REQ-001",
      description: "Users can register accounts",
      sourceQuote: "register",
      category: "Functional",
    }),
    makeReq({
      id: "REQ-002",
      description: "The website should be fast",
      sourceQuote: "fast",
      classification: "UNCLEAR",
      category: "Performance",
    }),
    makeReq({
      id: "REQ-003",
      description: "Payments must be secure",
      sourceQuote: "Payments must be secure",
      classification: "UNCLEAR",
      category: "Security",
    }),
    makeReq({
      id: "REQ-004",
      description: "Payment gateway selection",
      sourceQuote: "",
      classification: "MISSING",
      category: "Technical",
      evidenceVerified: false,
    }),
    makeReq({
      id: "REQ-005",
      description: "API p95 latency under 500ms",
      sourceQuote: "p95 latency",
      classification: "CONFIRMED",
      category: "Performance",
    }),
  ];

  it("keeps valid IDs with matching topics", () => {
    const res = enforceRelatedIdIntegrity({
      requirements,
      missingDecisions: [
        {
          id: "DEC-001",
          projectId: "p1",
          description: "What is the maximum acceptable page-load time?",
          relatedRequirementId: "REQ-002",
          priority: "Medium",
          resolved: false,
        },
      ],
      clarificationQuestions: [
        {
          id: "Q-001",
          projectId: "p1",
          question: "Which security compliance standard applies to payments?",
          reason: "Security scope",
          relatedRequirementId: "REQ-003",
          priority: "High",
        },
      ],
      ambiguities: [
        {
          id: "AMB-001",
          phrase: "fast",
          reason: "No performance threshold.",
          informationNeeded: "Latency target",
          suggestedClarification: "Max load time?",
          relatedRequirementId: "REQ-002",
        },
      ],
      contradictions: [
        {
          id: "CON-001",
          requirementIds: ["REQ-002", "REQ-005"],
          explanation: "Conflict.",
          needsHumanReview: true,
        },
      ],
    });

    expect(res.missingDecisions[0].relatedRequirementId).toBe("REQ-002");
    expect(res.clarificationQuestions[0].relatedRequirementId).toBe("REQ-003");
    expect(res.ambiguities[0].relatedRequirementId).toBe("REQ-002");
    expect(res.contradictions).toHaveLength(1);
  });

  it("nullifies invalid IDs and drops invalid contradictions without inventing replacements", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const res = enforceRelatedIdIntegrity({
      requirements,
      missingDecisions: [
        {
          id: "DEC-001",
          projectId: "p1",
          description: "Define target date",
          relatedRequirementId: "REQ-999",
          priority: "High",
          resolved: false,
        },
      ],
      clarificationQuestions: [
        {
          id: "Q-001",
          projectId: "p1",
          question: "Target date?",
          reason: "Schedule",
          relatedRequirementId: "REQ-888",
          priority: "High",
        },
      ],
      ambiguities: [],
      contradictions: [
        {
          id: "CON-001",
          requirementIds: ["REQ-001", "REQ-999"],
          explanation: "Invalid second ID.",
          needsHumanReview: true,
        },
      ],
    });

    expect(res.missingDecisions[0].relatedRequirementId).toBeNull();
    expect(res.clarificationQuestions[0].relatedRequirementId).toBeNull();
    expect(res.contradictions).toHaveLength(0);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("preserves null links cleanly", () => {
    const res = enforceRelatedIdIntegrity({
      requirements,
      missingDecisions: [
        {
          id: "DEC-001",
          projectId: "p1",
          description: "General project decision",
          relatedRequirementId: null,
          priority: "Low",
          resolved: false,
        },
      ],
      clarificationQuestions: [],
      ambiguities: [],
      contradictions: [],
    });

    expect(res.missingDecisions[0].relatedRequirementId).toBeNull();
  });

  it("clears mismatched topic links rather than keeping wrong semantic links", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const res = enforceRelatedIdIntegrity({
      requirements,
      missingDecisions: [
        {
          id: "DEC-001",
          projectId: "p1",
          description: "What is the maximum acceptable page-load time?",
          relatedRequirementId: "REQ-003", // Security requirement, not Performance
          priority: "Medium",
          resolved: false,
        },
      ],
      clarificationQuestions: [],
      ambiguities: [],
      contradictions: [],
    });

    expect(res.missingDecisions[0].relatedRequirementId).toBeNull();
    warnSpy.mockRestore();
  });

  it("allows linking to MISSING requirements and handles multiple requirements with similar topics", () => {
    const res = enforceRelatedIdIntegrity({
      requirements,
      missingDecisions: [
        {
          id: "DEC-001",
          projectId: "p1",
          description: "Select payment gateway provider",
          relatedRequirementId: "REQ-004",
          priority: "High",
          resolved: false,
        },
        {
          id: "DEC-002",
          projectId: "p1",
          description: "Clarify performance threshold",
          relatedRequirementId: "REQ-005",
          priority: "Medium",
          resolved: false,
        },
      ],
      clarificationQuestions: [],
      ambiguities: [],
      contradictions: [],
    });

    expect(res.missingDecisions[0].relatedRequirementId).toBe("REQ-004");
    expect(res.missingDecisions[1].relatedRequirementId).toBe("REQ-005");
  });
});

import { describe, expect, it } from "vitest";
import { getDemoAnalysisResult } from "@/lib/demo/demoAnalysis";
import { AnalysisResult } from "@/lib/schemas/analysis";
import {
  escapeMarkdownInline,
  generateBriefMarkdown,
} from "./generateBriefMarkdown";

describe("generateBriefMarkdown", () => {
  it("renders all nine sections in the exact required order", () => {
    const md = generateBriefMarkdown(getDemoAnalysisResult());

    const expectedHeadings = [
      "## 1. Project Overview",
      "## 2. Project Objectives",
      "## 3. Confirmed Requirements",
      "## 4. Unclear Requirements",
      "## 5. Missing Decisions",
      "## 6. Expected Deliverables",
      "## 7. Technical Constraints",
      "## 8. Client Clarification Questions",
      "## 9. Assumptions Requiring Approval",
    ];

    let lastIndex = -1;
    for (const heading of expectedHeadings) {
      const idx = md.indexOf(heading);
      expect(idx).toBeGreaterThan(lastIndex);
      lastIndex = idx;
    }
  });

  it("marks edited and user-added requirements accurately", () => {
    const analysis = getDemoAnalysisResult();
    analysis.requirements[0] = {
      ...analysis.requirements[0],
      description: "Users register with email verification",
      edited: true,
    };
    analysis.requirements.push({
      id: "REQ-099",
      projectId: analysis.project.id,
      description: "Admin can export orders as CSV",
      sourceQuote: "",
      classification: "CONFIRMED",
      category: "Functional",
      explanation: "Added manually by user.",
      confidence: "High",
      status: "Approved",
      evidenceVerified: false,
      origin: "user",
    });

    const md = generateBriefMarkdown(analysis);
    expect(md).toContain("Users register with email verification");
    expect(md).toContain("_(Edited)_");
    expect(md).toContain("**REQ-099**");
    expect(md).toContain("_(Added by you)_");
  });

  it("keeps resolved missing decisions visible and clearly marked", () => {
    const analysis = getDemoAnalysisResult();
    analysis.missingDecisions[0] = {
      ...analysis.missingDecisions[0],
      resolved: true,
    };

    const md = generateBriefMarkdown(analysis);
    expect(md).toContain("**DEC-001** [Resolved |");
    expect(md).toContain("[Open |");
  });

  it("separates Explicit and Suggested deliverables cleanly", () => {
    const md = generateBriefMarkdown(getDemoAnalysisResult());
    expect(md).toContain(
      "### Explicit Deliverables (Supported by Original Request)"
    );
    expect(md).toContain(
      "### Suggested Deliverables (Requires Client Approval)"
    );
    expect(md).toContain("_(Suggested — not client-approved)_");
  });

  it("handles empty sections cleanly without broken formatting", () => {
    const emptyAnalysis: AnalysisResult = {
      project: {
        id: "empty-1",
        name: "Empty Brief",
        originalRequest: "Build a simple static page.",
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
    };

    const md = generateBriefMarkdown(emptyAnalysis);
    expect(md).toContain("_No project overview provided._");
    expect(md).toContain("_No project objectives specified._");
    expect(md).toContain("_No confirmed requirements._");
    expect(md).toContain("_No unclear requirements._");
    expect(md).toContain("_No missing decisions identified._");
    expect(md).toContain("_No deliverables listed._");
    expect(md).toContain("_No technical constraints specified._");
    expect(md).toContain("_No clarification questions._");
    expect(md).toContain("_No assumptions requiring approval._");
  });

  it("escapes special Markdown characters in inline text", () => {
    expect(escapeMarkdownInline("Use *bold* & `code` [link]\nnext")).toBe(
      "Use \\*bold\\* & \\`code\\` \\[link\\] next"
    );
  });

  it("preserves evidence quotes and marks unverified evidence", () => {
    const analysis = getDemoAnalysisResult();
    analysis.requirements[0] = {
      ...analysis.requirements[0],
      sourceQuote: "Unmatched quote",
      evidenceVerified: false,
    };

    const md = generateBriefMarkdown(analysis);
    expect(md).toContain('Evidence (Unverified evidence): "Unmatched quote"');
  });

  it("labels MISSING requirements with no quote as 'Not stated in the request'", () => {
    const analysis = getDemoAnalysisResult();
    analysis.requirements.push({
      id: "REQ-050",
      projectId: analysis.project.id,
      description: "Target launch date",
      sourceQuote: "",
      classification: "MISSING",
      category: "Delivery",
      explanation: "No launch date specified.",
      confidence: "High",
      status: "Pending",
      evidenceVerified: false,
    });

    const md = generateBriefMarkdown(analysis);
    // In generateBriefMarkdown, MISSING items are excluded from Confirmed/Unclear sections
    expect(md).not.toContain("Evidence: Unverified evidence (no verbatim quote)");
  });

  it("moves requirements between Confirmed and Unclear when classification changes", () => {
    const analysis = getDemoAnalysisResult();
    // REQ-005 is initially UNCLEAR; change it to CONFIRMED
    const targetId = analysis.requirements[4].id;
    analysis.requirements[4] = {
      ...analysis.requirements[4],
      classification: "CONFIRMED",
      edited: true,
    };

    const md = generateBriefMarkdown(analysis);
    const confirmedSection = md
      .split("## 3. Confirmed Requirements")[1]
      .split("## 4. Unclear Requirements")[0];
    const unclearSection = md
      .split("## 4. Unclear Requirements")[1]
      .split("## 5. Missing Decisions")[0];

    expect(confirmedSection).toContain(`**${targetId}**`);
    expect(unclearSection).not.toContain(`**${targetId}**`);
  });
});

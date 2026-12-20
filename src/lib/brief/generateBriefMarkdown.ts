import { AnalysisResult, Requirement } from "@/lib/schemas/analysis";

/**
 * Escapes Markdown-significant characters in inline text so user or client
 * strings do not break headings, lists, or emphasis when pasted.
 */
export function escapeMarkdownInline(text: string): string {
  return text
    .replace(/\r?\n+/g, " ")
    .replace(/([\\`*_[\]<>])/g, "\\$1")
    .trim();
}

function formatProvenanceTags(item: {
  origin?: "ai" | "user";
  edited?: boolean;
}): string {
  const tags: string[] = [];
  if (item.origin === "user") tags.push("Added by you");
  if (item.edited) tags.push("Edited");
  return tags.length > 0 ? ` _(${tags.join(", ")})_` : "";
}

function formatRequirementLine(req: Requirement): string {
  const tags = formatProvenanceTags(req);
  const evidenceNote = req.sourceQuote
    ? req.evidenceVerified
      ? `Evidence: "${escapeMarkdownInline(req.sourceQuote)}"`
      : `Evidence (Unverified evidence): "${escapeMarkdownInline(
          req.sourceQuote
        )}"`
    : req.classification === "MISSING"
    ? "Evidence: None (missing from original request)"
    : "Evidence: Unverified evidence (no verbatim quote)";

  return `- **${req.id}** [${req.category} | Extraction confidence: ${
    req.confidence
  }]${tags}: ${escapeMarkdownInline(req.description)}\n  - ${evidenceNote}`;
}

export function generateBriefMarkdown(analysis: AnalysisResult): string {
  const lines: string[] = [];
  const projectTitle = escapeMarkdownInline(
    analysis.project.name || "Untitled Project"
  );

  lines.push(`# Project Brief: ${projectTitle}`);
  lines.push("");

  // 1. Project overview
  lines.push("## 1. Project Overview");
  lines.push(
    analysis.brief.overview.trim()
      ? escapeMarkdownInline(analysis.brief.overview)
      : "_No project overview provided._"
  );
  lines.push("");

  // 2. Project objectives
  lines.push("## 2. Project Objectives");
  if (analysis.brief.objectives.length === 0) {
    lines.push("_No project objectives specified._");
  } else {
    for (const obj of analysis.brief.objectives) {
      if (obj.trim()) {
        lines.push(`- ${escapeMarkdownInline(obj)}`);
      }
    }
  }
  lines.push("");

  // 3. Confirmed requirements
  const confirmed = analysis.requirements.filter(
    (r) => r.classification === "CONFIRMED"
  );
  lines.push("## 3. Confirmed Requirements");
  if (confirmed.length === 0) {
    lines.push("_No confirmed requirements._");
  } else {
    for (const req of confirmed) {
      lines.push(formatRequirementLine(req));
    }
  }
  lines.push("");

  // 4. Unclear requirements
  const unclear = analysis.requirements.filter(
    (r) => r.classification === "UNCLEAR"
  );
  lines.push("## 4. Unclear Requirements");
  if (unclear.length === 0) {
    lines.push("_No unclear requirements._");
  } else {
    for (const req of unclear) {
      lines.push(formatRequirementLine(req));
    }
  }
  lines.push("");

  // 5. Missing decisions
  lines.push("## 5. Missing Decisions");
  if (analysis.missingDecisions.length === 0) {
    lines.push("_No missing decisions identified._");
  } else {
    for (const dec of analysis.missingDecisions) {
      const statusLabel = dec.resolved ? "Resolved" : "Open";
      const rel = dec.relatedRequirementId
        ? ` (Related: ${dec.relatedRequirementId})`
        : "";
      const tags = formatProvenanceTags(dec);
      lines.push(
        `- **${dec.id}** [${statusLabel} | ${dec.priority} Priority]${rel}${tags}: ${escapeMarkdownInline(
          dec.description
        )}`
      );
    }
  }
  lines.push("");

  // 6. Expected deliverables
  lines.push("## 6. Expected Deliverables");
  const explicitDeliverables = analysis.deliverables.filter(
    (d) => d.sourceType === "Explicit"
  );
  const suggestedDeliverables = analysis.deliverables.filter(
    (d) => d.sourceType === "Suggested"
  );
  if (analysis.deliverables.length === 0) {
    lines.push("_No deliverables listed._");
  } else {
    lines.push("### Explicit Deliverables (Supported by Original Request)");
    if (explicitDeliverables.length === 0) {
      lines.push("_None._");
    } else {
      for (const del of explicitDeliverables) {
        const check = del.completed ? "x" : " ";
        const tags = formatProvenanceTags(del);
        lines.push(
          `- [${check}] **${del.id}**${tags}: ${escapeMarkdownInline(
            del.description
          )}`
        );
      }
    }
    lines.push("");
    lines.push("### Suggested Deliverables (Requires Client Approval)");
    if (suggestedDeliverables.length === 0) {
      lines.push("_None._");
    } else {
      for (const del of suggestedDeliverables) {
        const check = del.completed ? "x" : " ";
        const tags = formatProvenanceTags(del);
        lines.push(
          `- [${check}] **${del.id}** _(Suggested — not client-approved)_${tags}: ${escapeMarkdownInline(
            del.description
          )}`
        );
      }
    }
  }
  lines.push("");

  // 7. Technical constraints
  lines.push("## 7. Technical Constraints");
  if (analysis.brief.technicalConstraints.length === 0) {
    lines.push("_No technical constraints specified._");
  } else {
    for (const item of analysis.brief.technicalConstraints) {
      if (item.trim()) {
        lines.push(`- ${escapeMarkdownInline(item)}`);
      }
    }
  }
  lines.push("");

  // 8. Client clarification questions
  lines.push("## 8. Client Clarification Questions");
  if (analysis.clarificationQuestions.length === 0) {
    lines.push("_No clarification questions._");
  } else {
    for (const q of analysis.clarificationQuestions) {
      const rel = q.relatedRequirementId
        ? ` (Related: ${q.relatedRequirementId})`
        : "";
      const tags = formatProvenanceTags(q);
      lines.push(
        `- **${q.id}** [${q.priority} Priority]${rel}${tags}: ${escapeMarkdownInline(
          q.question
        )} — _Reason: ${escapeMarkdownInline(q.reason)}_`
      );
    }
  }
  lines.push("");

  // 9. Assumptions requiring approval
  lines.push("## 9. Assumptions Requiring Approval");
  if (analysis.brief.assumptionsRequiringApproval.length === 0) {
    lines.push("_No assumptions requiring approval._");
  } else {
    for (const assumption of analysis.brief.assumptionsRequiringApproval) {
      if (assumption.trim()) {
        lines.push(`- ${escapeMarkdownInline(assumption)}`);
      }
    }
  }

  return lines.join("\n").trimEnd() + "\n";
}

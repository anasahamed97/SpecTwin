import {
  Ambiguity,
  AnalysisResult,
  ClarificationQuestion,
  Deliverable,
  MissingDecision,
  PriorityLevel,
  Requirement,
} from "@/lib/schemas/analysis";
import { chunkTextIntoSentences } from "@/lib/voice/voiceHelpers";

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

function plural(count: number, singular: string, pluralWord: string): string {
  return count === 1 ? singular : pluralWord;
}

function ensurePeriod(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return /[.!?।]$/.test(clean) ? clean : `${clean}.`;
}

export function getSortedQuestions(
  questions: ClarificationQuestion[]
): ClarificationQuestion[] {
  return [...questions].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );
}

export function getTopQuestions(
  questions: ClarificationQuestion[],
  limit: number = 3
): ClarificationQuestion[] {
  return getSortedQuestions(questions).slice(0, limit);
}

/**
 * Deterministic plain-English overview sentence computed strictly from
 * existing analysis state (handles zero, one, many, and all-clear cases).
 */
export function buildPlainEnglishSummary(analysis: AnalysisResult): string {
  const total = analysis.requirements.length;
  const confirmed = analysis.requirements.filter(
    (r) => r.classification === "CONFIRMED"
  ).length;
  const unclear = analysis.requirements.filter(
    (r) => r.classification === "UNCLEAR"
  ).length;
  const missingReqs = analysis.requirements.filter(
    (r) => r.classification === "MISSING"
  ).length;
  const openDecisions = analysis.missingDecisions.filter(
    (d) => !d.resolved
  ).length;
  const contradictions = analysis.contradictions.length;
  const highPriorityQuestions = analysis.clarificationQuestions.filter(
    (q) => q.priority === "High"
  ).length;
  const totalQuestions = analysis.clarificationQuestions.length;

  if (total === 0) {
    return "No requirements were extracted yet. Add a requirement or re-run analysis to build your brief.";
  }

  const reqPart = `We found ${total} ${plural(
    total,
    "requirement",
    "requirements"
  )}: ${confirmed} ${plural(confirmed, "is", "are")} clear`;

  const unclearPart =
    unclear > 0
      ? `, ${unclear} ${plural(
          unclear,
          "needs",
          "need"
        )} clarification`
      : "";

  const missingReqPart =
    missingReqs > 0
      ? `, and ${missingReqs} ${plural(
          missingReqs,
          "is",
          "are"
        )} missing`
      : "";

  const firstSentence = `${reqPart}${unclearPart}${missingReqPart}.`;

  // All-clear case
  if (
    unclear === 0 &&
    missingReqs === 0 &&
    openDecisions === 0 &&
    contradictions === 0 &&
    totalQuestions === 0
  ) {
    return `${firstSentence} Everything looks clear and ready to edit or copy as a project brief.`;
  }

  const sentences = [firstSentence];

  if (openDecisions > 0) {
    sentences.push(
      `${openDecisions} ${plural(
        openDecisions,
        "decision is",
        "decisions are"
      )} still missing.`
    );
  }

  if (contradictions > 0) {
    sentences.push(
      `${contradictions} potential ${plural(
        contradictions,
        "conflict needs",
        "conflicts need"
      )} your review.`
    );
  }

  if (highPriorityQuestions > 0) {
    sentences.push(
      `Start by sending the ${highPriorityQuestions} high-priority ${plural(
        highPriorityQuestions,
        "question",
        "questions"
      )} to your client.`
    );
  } else if (totalQuestions > 0) {
    sentences.push(
      `Start by reviewing the ${totalQuestions} client ${plural(
        totalQuestions,
        "question",
        "questions"
      )}.`
    );
  } else if (unclear > 0) {
    sentences.push("Review the items that need clarification before building.");
  }

  return sentences.join(" ");
}

/**
 * Generates a polite, ready-to-send plain-text email containing all current
 * client clarification questions sorted High -> Medium -> Low.
 */
export function buildClientQuestionsEmail(analysis: AnalysisResult): string {
  const projectName = (analysis.project.name || "your project").trim();
  const sorted = getSortedQuestions(analysis.clarificationQuestions);

  if (sorted.length === 0) {
    return `Hi,\n\nThanks for sharing the request for ${projectName}. We reviewed everything and do not have any open clarification questions at the moment.\n\nBest regards,`;
  }

  const lines: string[] = [
    `Subject: Quick clarification questions — ${projectName}`,
    "",
    "Hi,",
    "",
    `Thanks for sharing the project request for ${projectName}. Before we lock the scope and timeline, could you help clarify the following points?`,
    "",
  ];

  sorted.forEach((q, idx) => {
    lines.push(`${idx + 1}. [${q.priority} Priority] ${q.question.trim()}`);
  });

  lines.push("");
  lines.push(
    "Once we have your answers, we will update the project brief and share the finalized scope for your approval."
  );
  lines.push("");
  lines.push("Best regards,");

  return lines.join("\n");
}

export function buildOverviewSpeechChunks(analysis: AnalysisResult): string[] {
  const chunks: string[] = [];
  chunks.push(...chunkTextIntoSentences(buildPlainEnglishSummary(analysis)));

  chunks.push(
    "Next steps. Step 1: Send the high-priority questions. Step 2: Review items that need clarification. Step 3: Edit and copy the brief."
  );

  const top = getTopQuestions(analysis.clarificationQuestions, 3);
  if (top.length > 0) {
    chunks.push(
      `Top ${top.length === 1 ? "question" : `${top.length} questions`} to ask your client.`
    );
    top.forEach((q) => {
      chunks.push(...chunkTextIntoSentences(ensurePeriod(q.question)));
    });
  }

  return chunks;
}

export function buildRequirementsSpeechChunks(
  requirements: Requirement[]
): string[] {
  if (requirements.length === 0) return [];
  const chunks: string[] = [];
  for (const req of requirements) {
    const label =
      req.classification === "CONFIRMED"
        ? "Confirmed"
        : req.classification === "UNCLEAR"
        ? "Unclear"
        : "Missing";
    chunks.push(
      ...chunkTextIntoSentences(`${label}: ${ensurePeriod(req.description)}`)
    );
  }
  return chunks;
}

export function buildAmbiguitiesSpeechChunks(
  ambiguities: Ambiguity[]
): string[] {
  if (ambiguities.length === 0) return [];
  const chunks: string[] = [];
  for (const amb of ambiguities) {
    const text = `${amb.phrase}. Why it is vague: ${ensurePeriod(
      amb.reason
    )} What to ask: ${ensurePeriod(amb.suggestedClarification)}`;
    chunks.push(...chunkTextIntoSentences(text));
  }
  return chunks;
}

export function buildMissingDecisionsSpeechChunks(
  decisions: MissingDecision[]
): string[] {
  if (decisions.length === 0) return [];
  const chunks: string[] = [];
  for (const dec of decisions) {
    const state = dec.resolved ? "Resolved" : "Open";
    chunks.push(
      ...chunkTextIntoSentences(
        `${state}, ${dec.priority} priority: ${ensurePeriod(dec.description)}`
      )
    );
  }
  return chunks;
}

export function buildDeliverablesSpeechChunks(
  deliverables: Deliverable[]
): string[] {
  if (deliverables.length === 0) return [];
  const chunks: string[] = [];
  for (const del of deliverables) {
    const kind =
      del.sourceType === "Explicit" ? "Explicit" : "Suggested, not approved";
    chunks.push(
      ...chunkTextIntoSentences(`${kind}: ${ensurePeriod(del.description)}`)
    );
  }
  return chunks;
}

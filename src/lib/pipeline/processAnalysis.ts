import {
  Ambiguity,
  AnalysisResult,
  ClarificationQuestion,
  Contradiction,
  Deliverable,
  LLMAnalysisPayload,
  MissingDecision,
  PriorityLevel,
  Requirement,
} from "@/lib/schemas/analysis";

export const VAGUE_KEYWORDS = [
  "modern",
  "fast",
  "secure",
  "user-friendly",
  "scalable",
  "affordable",
  "high performance",
  "asap",
  "mobile-friendly",
  "easy to use",
  "robust",
  "seamless",
] as const;

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

function formatIndexId(prefix: string, index: number): string {
  return `${prefix}-${String(index + 1).padStart(3, "0")}`;
}

/**
 * Normalizes whitespace, case, and punctuation for resilient substring matching
 * while preventing fabricated quotes.
 */
export function normalizeForEvidence(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function verifySourceQuote(
  sourceQuote: string,
  originalRequest: string
): boolean {
  const trimmedQuote = sourceQuote.trim();
  if (!trimmedQuote) {
    return false;
  }

  const normalizedRequest = normalizeForEvidence(originalRequest);
  const normalizedQuote = normalizeForEvidence(trimmedQuote);

  if (!normalizedQuote || normalizedQuote.length < 3) {
    return false;
  }

  return normalizedRequest.includes(normalizedQuote);
}

/**
 * Cross-checks the original request against a deterministic vague-word list
 * and adds any undetected vague phrases to ambiguities.
 */
export function detectMissingVagueKeywords(
  originalRequest: string,
  existingAmbiguities: Ambiguity[]
): Ambiguity[] {
  const normalizedRequest = normalizeForEvidence(originalRequest);
  const existingPhrases = existingAmbiguities.map((item) =>
    normalizeForEvidence(item.phrase)
  );

  const additions: Ambiguity[] = [];
  for (const keyword of VAGUE_KEYWORDS) {
    const normalizedKeyword = normalizeForEvidence(keyword);
    const pattern = new RegExp(
      `(^|\\s)${normalizedKeyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`
    );
    if (!pattern.test(normalizedRequest)) {
      continue;
    }

    const alreadyCovered = existingPhrases.some(
      (phrase) =>
        phrase.includes(normalizedKeyword) || normalizedKeyword.includes(phrase)
    );
    if (alreadyCovered) {
      continue;
    }

    additions.push({
      id: formatIndexId("AMB", existingAmbiguities.length + additions.length),
      phrase: keyword,
      reason: `The term "${keyword}" is subjective or unmeasured in the original request.`,
      informationNeeded: `Define measurable acceptance criteria or concrete scope for "${keyword}".`,
      suggestedClarification: `What specific, testable target defines "${keyword}" for this project?`,
      relatedRequirementId: null,
    });
  }

  return additions;
}

export function processAnalysisPayload(params: {
  projectId: string;
  projectName: string;
  originalRequest: string;
  payload: LLMAnalysisPayload;
  nowIso?: string;
}): AnalysisResult {
  const timestamp = params.nowIso ?? new Date().toISOString();

  const requirements: Requirement[] = params.payload.requirements.map(
    (req, index) => {
      const isMissing = req.classification === "MISSING";
      const trimmedQuote = req.sourceQuote.trim();
      const evidenceVerified = isMissing
        ? false
        : verifySourceQuote(trimmedQuote, params.originalRequest);

      return {
        id: formatIndexId("REQ", index),
        projectId: params.projectId,
        description: req.description.trim(),
        sourceQuote: trimmedQuote,
        classification: req.classification,
        category: req.category,
        explanation: req.explanation.trim(),
        confidence: req.confidence,
        status: "Pending",
        evidenceVerified,
      };
    }
  );

  const resolveReqId = (index: number | null | undefined): string | null => {
    if (index === null || index === undefined) return null;
    return requirements[index]?.id ?? null;
  };

  const llmAmbiguities: Ambiguity[] = params.payload.ambiguities.map(
    (amb, index) => ({
      id: formatIndexId("AMB", index),
      phrase: amb.phrase.trim(),
      reason: amb.reason.trim(),
      informationNeeded: amb.informationNeeded.trim(),
      suggestedClarification: amb.suggestedClarification.trim(),
      relatedRequirementId: resolveReqId(amb.relatedRequirementIndex),
    })
  );

  const keywordAmbiguities = detectMissingVagueKeywords(
    params.originalRequest,
    llmAmbiguities
  );
  const ambiguities = [...llmAmbiguities, ...keywordAmbiguities];

  const contradictions: Contradiction[] = params.payload.contradictions
    .map((con, index) => {
      const mappedIds = con.requirementIndices
        .map((reqIndex) => requirements[reqIndex]?.id)
        .filter((id): id is string => Boolean(id));
      const uniqueIds = Array.from(new Set(mappedIds));
      if (uniqueIds.length < 2) {
        return null;
      }
      return {
        id: formatIndexId("CON", index),
        requirementIds: uniqueIds,
        explanation: con.explanation.trim(),
        needsHumanReview: true as const,
      };
    })
    .filter((item): item is Contradiction => item !== null);

  const missingDecisions: MissingDecision[] =
    params.payload.missingDecisions.map((dec, index) => ({
      id: formatIndexId("DEC", index),
      projectId: params.projectId,
      description: dec.description.trim(),
      relatedRequirementId: resolveReqId(dec.relatedRequirementIndex),
      priority: dec.priority,
      resolved: false,
    }));

  const clarificationQuestions: ClarificationQuestion[] =
    params.payload.clarificationQuestions
      .map((q, index) => ({
        id: formatIndexId("Q", index),
        projectId: params.projectId,
        question: q.question.trim(),
        reason: q.reason.trim(),
        relatedRequirementId: resolveReqId(q.relatedRequirementIndex),
        priority: q.priority,
      }))
      .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

  const deliverables: Deliverable[] = params.payload.deliverables.map(
    (del, index) => ({
      id: formatIndexId("DEL", index),
      projectId: params.projectId,
      description: del.description.trim(),
      sourceType: del.sourceType,
      completed: false,
    })
  );

  return {
    project: {
      id: params.projectId,
      name: params.projectName.trim() || "Untitled Project",
      originalRequest: params.originalRequest,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    requirements,
    missingDecisions,
    ambiguities,
    contradictions,
    deliverables,
    clarificationQuestions,
    brief: {
      overview: params.payload.overview.trim(),
      objectives: params.payload.objectives.map((item) => item.trim()),
      technicalConstraints: params.payload.technicalConstraints.map((item) =>
        item.trim()
      ),
      assumptionsRequiringApproval:
        params.payload.assumptionsRequiringApproval.map((item) => item.trim()),
    },
  };
}

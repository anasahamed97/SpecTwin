import {
  normalizeWithIndexMap,
  verifyAndSnapEvidence,
} from "@/lib/pipeline/evidenceVerification";
import { enforceRelatedIdIntegrity } from "@/lib/pipeline/relatedIdIntegrity";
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

const MAX_MISSING_DECISIONS = 8;

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "what",
  "which",
  "will",
  "must",
  "should",
  "need",
  "needed",
  "are",
  "from",
  "into",
  "have",
  "be",
  "to",
  "of",
  "in",
  "on",
  "or",
  "a",
  "an",
]);

function extractTopicTokens(text: string): Set<string> {
  return new Set(
    normalizeForEvidence(text)
      .split(" ")
      .filter((token) => token.length > 2 && !STOP_WORDS.has(token))
  );
}

function areDecisionsSimilar(a: string, b: string): boolean {
  const normA = normalizeForEvidence(a);
  const normB = normalizeForEvidence(b);
  if (!normA || !normB) return false;
  if (normA.includes(normB) || normB.includes(normA)) return true;

  const topicPairs: Array<[string, string[]]> = [
    ["payment_gateway", ["payment gateway", "payment provider", "stripe", "paypal", "razorpay"]],
    ["currencies", ["currency", "currencies"]],
    ["refund", ["refund", "refunds", "return policy"]],
    ["performance", ["page load", "page-load", "latency", "response time", "performance threshold", "fast"]],
    ["mobile", ["mobile", "responsive", "breakpoint", "browsers", "screen resolution"]],
    ["deadline", ["launch date", "delivery date", "deadline", "asap", "timeline", "schedule"]],
    ["design", ["modern", "brand guideline", "design system", "ui style", "visual design"]],
  ];

  for (const [, keywords] of topicPairs) {
    const aMatches = keywords.some((kw) => normA.includes(normalizeForEvidence(kw)));
    const bMatches = keywords.some((kw) => normB.includes(normalizeForEvidence(kw)));
    if (aMatches && bMatches) return true;
  }

  const tokensA = extractTopicTokens(a);
  const tokensB = extractTopicTokens(b);
  if (tokensA.size === 0 || tokensB.size === 0) return false;

  let overlap = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) overlap += 1;
  }
  const minSize = Math.min(tokensA.size, tokensB.size);
  return overlap / minSize >= 0.7;
}

function buildTargetedDecisionForUnclear(req: Requirement): {
  description: string;
  priority: PriorityLevel;
} {
  const combined = normalizeForEvidence(`${req.description} ${req.sourceQuote}`);

  if (combined.includes("fast") || combined.includes("performance") || combined.includes("quickly")) {
    return {
      description: "Define maximum acceptable page-load time or measurable performance threshold.",
      priority: "Medium",
    };
  }
  if (combined.includes("mobile") || combined.includes("responsive")) {
    return {
      description: "Specify supported mobile devices, operating systems, browsers, and responsive breakpoints.",
      priority: "Medium",
    };
  }
  if (combined.includes("secure") || combined.includes("security") || combined.includes("private")) {
    return {
      description: "Define security requirements, authentication controls, and applicable compliance expectations.",
      priority: "High",
    };
  }
  if (combined.includes("asap") || combined.includes("deadline") || combined.includes("deliver")) {
    return {
      description: "Confirm exact target delivery date and milestone schedule.",
      priority: "High",
    };
  }
  if (combined.includes("modern") || combined.includes("sleek") || combined.includes("great ui") || combined.includes("user friendly")) {
    return {
      description: "Provide brand guidelines, design system, or reference UI examples for visual/UX sign-off.",
      priority: "Low",
    };
  }

  return {
    description: `Define measurable acceptance criteria for: "${req.description}".`,
    priority: "Medium",
  };
}

function buildMissingDecisions(params: {
  projectId: string;
  originalRequest: string;
  requirements: Requirement[];
  llmDecisions: LLMAnalysisPayload["missingDecisions"];
  resolveReqId: (index: number | null | undefined) => string | null;
}): MissingDecision[] {
  const candidates: Array<{
    description: string;
    relatedRequirementId: string | null;
    priority: PriorityLevel;
  }> = [];

  const addUnique = (candidate: {
    description: string;
    relatedRequirementId: string | null;
    priority: PriorityLevel;
  }) => {
    const trimmed = candidate.description.trim();
    if (!trimmed) return;
    const existing = candidates.find((c) => areDecisionsSimilar(c.description, trimmed));
    if (existing) {
      if (PRIORITY_ORDER[candidate.priority] < PRIORITY_ORDER[existing.priority]) {
        existing.priority = candidate.priority;
      }
      if (!existing.relatedRequirementId && candidate.relatedRequirementId) {
        existing.relatedRequirementId = candidate.relatedRequirementId;
      }
      return;
    }
    candidates.push({
      description: trimmed,
      relatedRequirementId: candidate.relatedRequirementId,
      priority: candidate.priority,
    });
  };

  for (const dec of params.llmDecisions) {
    addUnique({
      description: dec.description,
      relatedRequirementId: params.resolveReqId(dec.relatedRequirementIndex),
      priority: dec.priority,
    });
  }

  // Ensure every UNCLEAR requirement has a corresponding missing decision
  for (const req of params.requirements) {
    if (req.classification !== "UNCLEAR") continue;
    const hasLinked = candidates.some((c) => c.relatedRequirementId === req.id);
    const targeted = buildTargetedDecisionForUnclear(req);
    const hasSimilar = candidates.some((c) =>
      areDecisionsSimilar(c.description, targeted.description)
    );
    if (!hasLinked && !hasSimilar) {
      addUnique({
        description: targeted.description,
        relatedRequirementId: req.id,
        priority: targeted.priority,
      });
    }
  }

  // Payment-related requests must surface gateway, currencies, and refund policy
  const normalizedRequest = normalizeForEvidence(params.originalRequest);
  const paymentReq = params.requirements.find((r) =>
    /\b(payment|payments|purchase|checkout|billing|pay)\b/.test(
      normalizeForEvidence(`${r.description} ${r.sourceQuote}`)
    )
  );
  const isPaymentRequest =
    Boolean(paymentReq) ||
    /\b(payment|payments|purchase|checkout|billing)\b/.test(normalizedRequest);

  if (isPaymentRequest) {
    const paymentReqId = paymentReq?.id ?? null;
    addUnique({
      description: "Select payment gateway provider(s) and security/compliance scope.",
      relatedRequirementId: paymentReqId,
      priority: "High",
    });
    addUnique({
      description: "Specify supported currencies and tax/pricing rules.",
      relatedRequirementId: paymentReqId,
      priority: "High",
    });
    addUnique({
      description: "Define refund policy and cancellation/refund workflow.",
      relatedRequirementId: paymentReqId,
      priority: "Medium",
    });
  }

  return candidates
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
    .slice(0, MAX_MISSING_DECISIONS)
    .map((dec, index) => ({
      id: formatIndexId("DEC", index),
      projectId: params.projectId,
      description: dec.description,
      relatedRequirementId: dec.relatedRequirementId,
      priority: dec.priority,
      resolved: false,
    }));
}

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
  return verifyAndSnapEvidence(sourceQuote, originalRequest).verified;
}

export { normalizeWithIndexMap, verifyAndSnapEvidence };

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
      const match = isMissing
        ? { verified: false, snappedQuote: "" }
        : verifyAndSnapEvidence(req.sourceQuote, params.originalRequest);

      return {
        id: formatIndexId("REQ", index),
        projectId: params.projectId,
        description: req.description.trim(),
        sourceQuote: match.snappedQuote,
        classification: req.classification,
        category: req.category,
        explanation: req.explanation.trim(),
        confidence: req.confidence,
        status: "Pending",
        evidenceVerified: match.verified,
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

  const missingDecisions: MissingDecision[] = buildMissingDecisions({
    projectId: params.projectId,
    originalRequest: params.originalRequest,
    requirements,
    llmDecisions: params.payload.missingDecisions,
    resolveReqId,
  });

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

  const validatedRelations = enforceRelatedIdIntegrity({
    requirements,
    missingDecisions,
    clarificationQuestions,
    ambiguities,
    contradictions,
  });

  return {
    project: {
      id: params.projectId,
      name: params.projectName.trim() || "Untitled Project",
      originalRequest: params.originalRequest,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    requirements,
    missingDecisions: validatedRelations.missingDecisions,
    ambiguities: validatedRelations.ambiguities,
    contradictions: validatedRelations.contradictions,
    deliverables,
    clarificationQuestions: validatedRelations.clarificationQuestions,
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

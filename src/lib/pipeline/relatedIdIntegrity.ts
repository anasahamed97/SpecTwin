import {
  Ambiguity,
  ClarificationQuestion,
  Contradiction,
  MissingDecision,
  Requirement,
} from "@/lib/schemas/analysis";

const TOPIC_BUCKETS: Record<string, string[]> = {
  performance: [
    "fast",
    "performance",
    "latency",
    "page load",
    "page-load",
    "response time",
    "throughput",
    "p95",
    "sync",
    "quickly",
  ],
  security: [
    "secure",
    "security",
    "encryption",
    "pci",
    "auth",
    "authentication",
    "jwt",
    "password",
    "privacy",
    "private",
    "backup",
    "access control",
    "role-based",
  ],
  mobile: [
    "mobile",
    "responsive",
    "breakpoint",
    "ios",
    "android",
    "browser",
    "device",
    "screen",
  ],
  deadline: [
    "asap",
    "deadline",
    "delivery",
    "deliver",
    "launch date",
    "timeline",
    "schedule",
    "milestone",
  ],
  payment: [
    "payment",
    "payments",
    "purchase",
    "purchasing",
    "checkout",
    "gateway",
    "currency",
    "currencies",
    "refund",
    "billing",
  ],
  design: [
    "modern",
    "sleek",
    "ui",
    "ux",
    "design",
    "branding",
    "user-friendly",
    "visual",
  ],
  offline: ["offline", "connectivity", "internet"],
};

function normalizeLower(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

export function detectTopics(text: string): Set<string> {
  const norm = normalizeLower(text);
  const found = new Set<string>();
  for (const [topic, keywords] of Object.entries(TOPIC_BUCKETS)) {
    if (
      keywords.some((kw) => {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(norm);
      })
    ) {
      found.add(topic);
    }
  }
  return found;
}

/**
 * Checks whether an item (decision, question, or ambiguity) is semantically
 * compatible with the requirement it links to.
 * Returns true if compatible or if either side has no clear topic bucket.
 */
export function isTopicCompatible(
  itemText: string,
  requirement: Requirement
): boolean {
  const itemTopics = detectTopics(itemText);
  const reqTopics = detectTopics(
    `${requirement.description} ${requirement.sourceQuote} ${requirement.category}`
  );

  // If either side has no specific topic bucket, do not reject the link
  if (itemTopics.size === 0 || reqTopics.size === 0) {
    return true;
  }

  for (const topic of itemTopics) {
    if (reqTopics.has(topic)) {
      return true;
    }
  }

  return false;
}

function validateLink(
  itemType: "missingDecision" | "clarificationQuestion" | "ambiguity",
  itemId: string,
  itemText: string,
  relatedRequirementId: string | null | undefined,
  reqMap: Map<string, Requirement>
): string | null {
  if (!relatedRequirementId) {
    return null;
  }

  const targetReq = reqMap.get(relatedRequirementId);
  if (!targetReq) {
    console.warn("[SpecTwin relatedIdIntegrity] Invalid relatedRequirementId", {
      itemType,
      itemId,
      invalidId: relatedRequirementId,
    });
    return null;
  }

  if (!isTopicCompatible(itemText, targetReq)) {
    console.warn(
      "[SpecTwin relatedIdIntegrity] Topic mismatch cleared relatedRequirementId",
      {
        itemType,
        itemId,
        clearedId: relatedRequirementId,
      }
    );
    return null;
  }

  return relatedRequirementId;
}

export function enforceRelatedIdIntegrity(params: {
  requirements: Requirement[];
  missingDecisions: MissingDecision[];
  clarificationQuestions: ClarificationQuestion[];
  ambiguities: Ambiguity[];
  contradictions: Contradiction[];
}): {
  missingDecisions: MissingDecision[];
  clarificationQuestions: ClarificationQuestion[];
  ambiguities: Ambiguity[];
  contradictions: Contradiction[];
} {
  const reqMap = new Map<string, Requirement>(
    params.requirements.map((req) => [req.id, req])
  );

  const missingDecisions = params.missingDecisions.map((dec) => ({
    ...dec,
    relatedRequirementId: validateLink(
      "missingDecision",
      dec.id,
      dec.description,
      dec.relatedRequirementId,
      reqMap
    ),
  }));

  const clarificationQuestions = params.clarificationQuestions.map((q) => ({
    ...q,
    relatedRequirementId: validateLink(
      "clarificationQuestion",
      q.id,
      `${q.question} ${q.reason}`,
      q.relatedRequirementId,
      reqMap
    ),
  }));

  const ambiguities = params.ambiguities.map((amb) => ({
    ...amb,
    relatedRequirementId: validateLink(
      "ambiguity",
      amb.id,
      `${amb.phrase} ${amb.reason}`,
      amb.relatedRequirementId,
      reqMap
    ),
  }));

  const contradictions: Contradiction[] = [];
  for (const con of params.contradictions) {
    const validIds = Array.from(
      new Set(con.requirementIds.filter((id) => reqMap.has(id)))
    );
    if (validIds.length < 2) {
      console.warn(
        "[SpecTwin relatedIdIntegrity] Dropped contradiction with insufficient valid requirementIds",
        {
          contradictionId: con.id,
          originalCount: con.requirementIds.length,
          validCount: validIds.length,
        }
      );
      continue;
    }
    contradictions.push({
      ...con,
      requirementIds: validIds,
    });
  }

  return {
    missingDecisions,
    clarificationQuestions,
    ambiguities,
    contradictions,
  };
}

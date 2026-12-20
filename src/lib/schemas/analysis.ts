import { z } from "zod";

export const MIN_REQUEST_LENGTH = 20;
export const MAX_REQUEST_LENGTH = 5000;
export const MAX_PROJECT_NAME_LENGTH = 120;

export const RequirementClassificationSchema = z.enum([
  "CONFIRMED",
  "UNCLEAR",
  "MISSING",
]);
export type RequirementClassification = z.infer<
  typeof RequirementClassificationSchema
>;

export const RequirementCategorySchema = z.enum([
  "Functional",
  "Non-functional",
  "Performance",
  "Security",
  "Design",
  "Business",
  "Technical",
  "Delivery",
]);
export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;

export const ConfidenceLevelSchema = z.enum(["High", "Medium", "Low"]);
export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;

export const PriorityLevelSchema = z.enum(["High", "Medium", "Low"]);
export type PriorityLevel = z.infer<typeof PriorityLevelSchema>;

export const DeliverableSourceTypeSchema = z.enum(["Explicit", "Suggested"]);
export type DeliverableSourceType = z.infer<typeof DeliverableSourceTypeSchema>;

export const RequirementStatusSchema = z.enum([
  "Pending",
  "Approved",
  "Edited",
]);
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const AnalyseRequestSchema = z.object({
  projectName: z
    .string()
    .trim()
    .max(
      MAX_PROJECT_NAME_LENGTH,
      `Project name must be ${MAX_PROJECT_NAME_LENGTH} characters or fewer.`
    )
    .optional()
    .default("Untitled Project"),
  originalRequest: z
    .string()
    .trim()
    .min(
      MIN_REQUEST_LENGTH,
      `Project request must be at least ${MIN_REQUEST_LENGTH} characters.`
    )
    .max(
      MAX_REQUEST_LENGTH,
      `Project request must be ${MAX_REQUEST_LENGTH} characters or fewer.`
    ),
});
export type AnalyseRequestInput = z.infer<typeof AnalyseRequestSchema>;

export const ProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  originalRequest: z.string().min(1),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type Project = z.infer<typeof ProjectSchema>;

export const ItemOriginSchema = z.enum(["ai", "user"]);
export type ItemOrigin = z.infer<typeof ItemOriginSchema>;

export const RequirementSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  description: z.string().min(1),
  sourceQuote: z.string(),
  classification: RequirementClassificationSchema,
  category: RequirementCategorySchema,
  explanation: z.string().min(1),
  confidence: ConfidenceLevelSchema,
  status: RequirementStatusSchema,
  evidenceVerified: z.boolean(),
  origin: ItemOriginSchema.optional(),
  edited: z.boolean().optional(),
});
export type Requirement = z.infer<typeof RequirementSchema>;

export const MissingDecisionSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  description: z.string().min(1),
  relatedRequirementId: z.string().nullable().optional(),
  priority: PriorityLevelSchema,
  resolved: z.boolean(),
  origin: ItemOriginSchema.optional(),
  edited: z.boolean().optional(),
});
export type MissingDecision = z.infer<typeof MissingDecisionSchema>;

export const AmbiguitySchema = z.object({
  id: z.string().min(1),
  phrase: z.string().min(1),
  reason: z.string().min(1),
  informationNeeded: z.string().min(1),
  suggestedClarification: z.string().min(1),
  relatedRequirementId: z.string().nullable().optional(),
});
export type Ambiguity = z.infer<typeof AmbiguitySchema>;

export const ContradictionSchema = z.object({
  id: z.string().min(1),
  requirementIds: z.array(z.string().min(1)).min(2),
  explanation: z.string().min(1),
  needsHumanReview: z.literal(true),
});
export type Contradiction = z.infer<typeof ContradictionSchema>;

export const DeliverableSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  description: z.string().min(1),
  sourceType: DeliverableSourceTypeSchema,
  completed: z.boolean(),
  origin: ItemOriginSchema.optional(),
  edited: z.boolean().optional(),
});
export type Deliverable = z.infer<typeof DeliverableSchema>;

export const ClarificationQuestionSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  question: z.string().min(1),
  reason: z.string().min(1),
  relatedRequirementId: z.string().nullable().optional(),
  priority: PriorityLevelSchema,
  origin: ItemOriginSchema.optional(),
  edited: z.boolean().optional(),
});
export type ClarificationQuestion = z.infer<typeof ClarificationQuestionSchema>;

export const ProjectBriefSchema = z.object({
  overview: z.string(),
  objectives: z.array(z.string()),
  technicalConstraints: z.array(z.string()),
  assumptionsRequiringApproval: z.array(z.string()),
});
export type ProjectBrief = z.infer<typeof ProjectBriefSchema>;

/**
 * Structured JSON schema expected directly from the AI provider
 * before deterministic ID assignment and evidence verification.
 */
export const LLMAnalysisPayloadSchema = z.object({
  overview: z.string().min(1),
  objectives: z.array(z.string().min(1)).default([]),
  requirements: z
    .array(
      z.object({
        description: z.string().min(1),
        sourceQuote: z.string(),
        classification: RequirementClassificationSchema,
        category: RequirementCategorySchema,
        explanation: z.string().min(1),
        confidence: ConfidenceLevelSchema,
      })
    )
    .min(1),
  ambiguities: z
    .array(
      z.object({
        phrase: z.string().min(1),
        reason: z.string().min(1),
        informationNeeded: z.string().min(1),
        suggestedClarification: z.string().min(1),
        relatedRequirementIndex: z.number().int().min(0).nullable().optional(),
      })
    )
    .default([]),
  contradictions: z
    .array(
      z.object({
        requirementIndices: z.array(z.number().int().min(0)).min(2),
        explanation: z.string().min(1),
      })
    )
    .default([]),
  missingDecisions: z
    .array(
      z.object({
        description: z.string().min(1),
        relatedRequirementIndex: z.number().int().min(0).nullable().optional(),
        priority: PriorityLevelSchema,
      })
    )
    .default([]),
  clarificationQuestions: z
    .array(
      z.object({
        question: z.string().min(1),
        reason: z.string().min(1),
        relatedRequirementIndex: z.number().int().min(0).nullable().optional(),
        priority: PriorityLevelSchema,
      })
    )
    .default([]),
  deliverables: z
    .array(
      z.object({
        description: z.string().min(1),
        sourceType: DeliverableSourceTypeSchema,
      })
    )
    .default([]),
  technicalConstraints: z.array(z.string().min(1)).default([]),
  assumptionsRequiringApproval: z.array(z.string().min(1)).default([]),
});
export type LLMAnalysisPayload = z.infer<typeof LLMAnalysisPayloadSchema>;

export const AnalysisResultSchema = z.object({
  project: ProjectSchema,
  requirements: z.array(RequirementSchema),
  missingDecisions: z.array(MissingDecisionSchema),
  ambiguities: z.array(AmbiguitySchema),
  contradictions: z.array(ContradictionSchema),
  deliverables: z.array(DeliverableSchema),
  clarificationQuestions: z.array(ClarificationQuestionSchema),
  brief: ProjectBriefSchema,
});
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;

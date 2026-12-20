import { ZodError } from "zod";
import {
  LLMAnalysisPayload,
  LLMAnalysisPayloadSchema,
} from "@/lib/schemas/analysis";

export type AIProviderErrorCode =
  | "AI_NOT_CONFIGURED"
  | "UNSUPPORTED_PROVIDER"
  | "AI_TIMEOUT"
  | "AI_RATE_LIMITED"
  | "AI_PROVIDER_ERROR"
  | "MALFORMED_AI_RESPONSE"
  | "SCHEMA_VALIDATION_FAILED";

export class AIProviderError extends Error {
  public readonly code: AIProviderErrorCode;
  public readonly status: number;
  public readonly retryable: boolean;

  constructor(
    message: string,
    options: {
      code: AIProviderErrorCode;
      status: number;
      retryable: boolean;
    }
  ) {
    super(message);
    this.name = "AIProviderError";
    this.code = options.code;
    this.status = options.status;
    this.retryable = options.retryable;
  }
}

export interface AIProviderResponse {
  payload: LLMAnalysisPayload;
  modelUsed: string;
  fallbackUsed: boolean;
  retriedValidation: boolean;
}

export interface AIProviderAdapter {
  readonly providerName: string;
  analyseRequest(params: {
    projectName: string;
    originalRequest: string;
  }): Promise<AIProviderResponse>;
}

export interface GeminiAdapterConfig {
  apiKey?: string;
  primaryModel?: string;
  fallbackModel?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_PRIMARY_MODEL = "gemini-3.8-flash";
const DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_TIMEOUT_MS = 25_000;

function buildAnalysisPrompt(params: {
  projectName: string;
  originalRequest: string;
  validationFeedback?: string;
}): string {
  const basePrompt = `You are SpecTwin, a senior requirements intelligence engine.
Analyze the following client project request and return ONLY a valid JSON object matching the exact schema below.

STRICT RULES:
1. Never invent requirements, metrics, dates, technologies, or commitments not supported by the original request.
2. Every requirement's "sourceQuote" MUST be an exact verbatim substring copied from the Original Request. If an item is MISSING from the request, set "sourceQuote" to "".
3. Distinguish CONFIRMED, UNCLEAR, and MISSING carefully:
   - CONFIRMED: Explicitly stated with clear functional/measurable scope (e.g., "Users should be able to register" -> CONFIRMED).
   - UNCLEAR: Present in the request, but vague, subjective, or unmeasured (e.g., "modern", "fast", "secure", "user-friendly", "mobile-friendly", "scalable", "affordable", "ASAP"). NEVER classify vague adjectives or unmeasured quality claims as CONFIRMED!
   - MISSING: An important decision completely absent from the request (e.g., payment gateway, supported currencies, target launch date). Put these in "missingDecisions" (3-8 high-value gaps) and only add a requirement with classification "MISSING" if a critical specification is absent.
4. Do not claim a contradiction unless two statements in the request genuinely conflict.
5. Keep clarificationQuestions focused (typically 3-8 high-value questions) and sorted with High priority first.
6. In deliverables, mark items directly stated in the request as "Explicit" and inferred useful deliverables as "Suggested".

FEW-SHOT CLASSIFICATION EXAMPLES:
- Request snippet: "Users should be able to register" -> classification: "CONFIRMED", sourceQuote: "Users should be able to register"
- Request snippet: "The website should be fast" -> classification: "UNCLEAR", sourceQuote: "The website should be fast", explanation: "No measurable latency or page-load threshold is provided." + missingDecision: "What is the maximum acceptable page-load time?"
- Request snippet: "Payments must be secure" -> classification: "UNCLEAR", sourceQuote: "Payments must be secure", explanation: "No security standard (e.g., PCI-DSS) or payment provider is specified." + missingDecision: "Which payment gateway and security/compliance standard will be used?"
- Request snippet: "Deliver it ASAP" -> classification: "UNCLEAR", sourceQuote: "Deliver it ASAP", explanation: "ASAP is not a concrete calendar deadline." + missingDecision: "What is the exact target delivery date?"

JSON SCHEMA:
{
  "overview": "string - concise factual summary based only on the request",
  "objectives": ["string"],
  "requirements": [
    {
      "description": "string - atomic requirement",
      "sourceQuote": "string - exact verbatim quote from Original Request, or empty string if MISSING",
      "classification": "CONFIRMED | UNCLEAR | MISSING",
      "category": "Functional | Non-functional | Performance | Security | Design | Business | Technical | Delivery",
      "explanation": "string - why this classification applies",
      "confidence": "High | Medium | Low"
    }
  ],
  "ambiguities": [
    {
      "phrase": "string - vague phrase from Original Request",
      "reason": "string - why it is ambiguous",
      "informationNeeded": "string - what measurable or concrete detail is needed",
      "suggestedClarification": "string - suggested clarification question or target",
      "relatedRequirementIndex": 0
    }
  ],
  "contradictions": [
    {
      "requirementIndices": [0, 1],
      "explanation": "string - why these appear to conflict"
    }
  ],
  "missingDecisions": [
    {
      "description": "string - important unspecified decision",
      "relatedRequirementIndex": 0,
      "priority": "High | Medium | Low"
    }
  ],
  "clarificationQuestions": [
    {
      "question": "string",
      "reason": "string",
      "relatedRequirementIndex": 0,
      "priority": "High | Medium | Low"
    }
  ],
  "deliverables": [
    {
      "description": "string",
      "sourceType": "Explicit | Suggested"
    }
  ],
  "technicalConstraints": ["string"],
  "assumptionsRequiringApproval": ["string"]
}

Project Name: ${params.projectName}
Original Request:
"""
${params.originalRequest}
"""`;

  if (!params.validationFeedback) {
    return basePrompt;
  }

  return `${basePrompt}

PREVIOUS OUTPUT FAILED VALIDATION. Fix these exact schema issues and return ONLY valid JSON:
${params.validationFeedback}`;
}

function stripMarkdownJsonFences(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function formatZodIssues(error: ZodError): string {
  return error.issues
    .slice(0, 8)
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");
}

export class GoogleGeminiAdapter implements AIProviderAdapter {
  public readonly providerName = "google";
  private readonly apiKey: string;
  private readonly primaryModel: string;
  private readonly fallbackModel: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: GeminiAdapterConfig = {}) {
    this.apiKey = (config.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
    this.primaryModel = (
      config.primaryModel ??
      process.env.GEMINI_MODEL ??
      DEFAULT_PRIMARY_MODEL
    ).trim();
    this.fallbackModel = (
      config.fallbackModel ??
      process.env.GEMINI_FALLBACK_MODEL ??
      DEFAULT_FALLBACK_MODEL
    ).trim();
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  private async callModel(
    model: string,
    prompt: string
  ): Promise<unknown> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    let response: Response;
    try {
      response = await this.fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      if (
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError")
      ) {
        throw new AIProviderError(
          `The AI provider timed out after ${Math.round(
            this.timeoutMs / 1000
          )}s. Please try again.`,
          {
            code: "AI_TIMEOUT",
            status: 504,
            retryable: true,
          }
        );
      }

      throw new AIProviderError(
        "Unable to reach the AI provider. Check network connectivity and try again.",
        {
          code: "AI_PROVIDER_ERROR",
          status: 502,
          retryable: true,
        }
      );
    }

    if (response.status === 429) {
      throw new AIProviderError(
        "AI provider rate limit reached. Please wait a moment and retry.",
        {
          code: "AI_RATE_LIMITED",
          status: 429,
          retryable: true,
        }
      );
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new AIProviderError(
        `AI provider request failed (${response.status})${
          errorText ? `: ${errorText.slice(0, 200)}` : "."
        }`,
        {
          code: "AI_PROVIDER_ERROR",
          status: response.status >= 500 ? 502 : response.status,
          retryable: response.status >= 500 || response.status === 404,
        }
      );
    }

    const body = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText = body.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new AIProviderError(
        "AI provider returned an empty response.",
        {
          code: "MALFORMED_AI_RESPONSE",
          status: 502,
          retryable: true,
        }
      );
    }

    try {
      return JSON.parse(stripMarkdownJsonFences(rawText));
    } catch {
      throw new AIProviderError(
        "AI provider returned malformed JSON that could not be parsed.",
        {
          code: "MALFORMED_AI_RESPONSE",
          status: 502,
          retryable: true,
        }
      );
    }
  }

  private async invokeWithFallback(prompt: string): Promise<{
    rawJson: unknown;
    modelUsed: string;
    fallbackUsed: boolean;
  }> {
    try {
      const rawJson = await this.callModel(this.primaryModel, prompt);
      return {
        rawJson,
        modelUsed: this.primaryModel,
        fallbackUsed: false,
      };
    } catch (primaryError) {
      const shouldFallback =
        this.fallbackModel &&
        this.fallbackModel !== this.primaryModel &&
        primaryError instanceof AIProviderError &&
        primaryError.retryable;

      if (!shouldFallback) {
        throw primaryError;
      }

      const rawJson = await this.callModel(this.fallbackModel, prompt);
      return {
        rawJson,
        modelUsed: this.fallbackModel,
        fallbackUsed: true,
      };
    }
  }

  public async analyseRequest(params: {
    projectName: string;
    originalRequest: string;
  }): Promise<AIProviderResponse> {
    if (!this.apiKey) {
      throw new AIProviderError(
        "GEMINI_API_KEY is not configured on the server. Add it to .env.local to run live AI analysis.",
        {
          code: "AI_NOT_CONFIGURED",
          status: 503,
          retryable: false,
        }
      );
    }

    const firstPrompt = buildAnalysisPrompt(params);
    const firstAttempt = await this.invokeWithFallback(firstPrompt);
    const firstParsed = LLMAnalysisPayloadSchema.safeParse(firstAttempt.rawJson);

    if (firstParsed.success) {
      return {
        payload: firstParsed.data,
        modelUsed: firstAttempt.modelUsed,
        fallbackUsed: firstAttempt.fallbackUsed,
        retriedValidation: false,
      };
    }

    // Retry once with a corrective prompt on Zod validation failure
    const feedback = formatZodIssues(firstParsed.error);
    const retryPrompt = buildAnalysisPrompt({
      ...params,
      validationFeedback: feedback,
    });
    const secondAttempt = await this.invokeWithFallback(retryPrompt);
    const secondParsed = LLMAnalysisPayloadSchema.safeParse(
      secondAttempt.rawJson
    );

    if (secondParsed.success) {
      return {
        payload: secondParsed.data,
        modelUsed: secondAttempt.modelUsed,
        fallbackUsed: secondAttempt.fallbackUsed,
        retriedValidation: true,
      };
    }

    throw new AIProviderError(
      `AI response failed schema validation after retry: ${formatZodIssues(
        secondParsed.error
      )}`,
      {
        code: "SCHEMA_VALIDATION_FAILED",
        status: 502,
        retryable: true,
      }
    );
  }
}

export function getAIProvider(
  config?: GeminiAdapterConfig
): AIProviderAdapter {
  const provider = (process.env.AI_PROVIDER ?? "google").trim().toLowerCase();
  if (provider !== "google") {
    throw new AIProviderError(
      `Unsupported AI_PROVIDER "${provider}". Expected "google".`,
      {
        code: "UNSUPPORTED_PROVIDER",
        status: 500,
        retryable: false,
      }
    );
  }
  return new GoogleGeminiAdapter(config);
}

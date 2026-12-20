import { NextResponse } from "next/server";
import { AIProviderError, getAIProvider } from "@/lib/ai/provider";
import { verifyAndSnapEvidence } from "@/lib/pipeline/evidenceVerification";
import { processAnalysisPayload } from "@/lib/pipeline/processAnalysis";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { AnalyseRequestSchema } from "@/lib/schemas/analysis";

export const maxDuration = 60;

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rateLimit = checkRateLimit(clientIp);
  if (!rateLimit.allowed) {
    console.warn("[SpecTwin /api/analyse] status=429 errorCategory=RATE_LIMITED");
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: `Too many analysis requests (limit: ${rateLimit.limit} per 10 minutes). Please wait ${rateLimit.retryAfterSeconds}s before retrying.`,
          retryAfterSeconds: rateLimit.retryAfterSeconds,
          retryable: true,
        },
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_JSON",
          message: "Request body must be valid JSON.",
          retryable: false,
        },
      },
      { status: 400 }
    );
  }

  const parsedInput = AnalyseRequestSchema.safeParse(rawBody);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message:
            parsedInput.error.issues[0]?.message ??
            "Invalid project request input.",
          issues: parsedInput.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
          retryable: false,
        },
      },
      { status: 400 }
    );
  }

  try {
    const provider = getAIProvider();
    const projectName = parsedInput.data.projectName || "Untitled Project";
    const aiResponse = await provider.analyseRequest({
      projectName,
      originalRequest: parsedInput.data.originalRequest,
    });

    const processed = processAnalysisPayload({
      projectId: crypto.randomUUID(),
      projectName,
      originalRequest: parsedInput.data.originalRequest,
      payload: aiResponse.payload,
    });

    // Step 4 of evidence verification: 1 corrective retry for any non-MISSING unverified quotes
    const failingItems = processed.requirements
      .map((req, index) => ({ req, index }))
      .filter(
        ({ req }) =>
          req.classification !== "MISSING" && !req.evidenceVerified
      )
      .map(({ req, index }) => ({
        index,
        description: req.description,
        currentQuote: req.sourceQuote,
      }));

    let retriedEvidence = false;
    if (failingItems.length > 0) {
      retriedEvidence = true;
      const requotes = await provider.requoteUnverifiedEvidence({
        originalRequest: parsedInput.data.originalRequest,
        failingItems,
      });

      for (const item of requotes) {
        const targetReq = processed.requirements[item.index];
        if (!targetReq || targetReq.classification === "MISSING") continue;
        const match = verifyAndSnapEvidence(
          item.sourceQuote,
          parsedInput.data.originalRequest
        );
        if (match.verified) {
          targetReq.sourceQuote = match.snappedQuote;
          targetReq.evidenceVerified = true;
        }
      }
    }

    console.info(
      `[SpecTwin /api/analyse] status=200 provider=${provider.providerName} model=${aiResponse.modelUsed} fallbackUsed=${aiResponse.fallbackUsed} primaryMs=${aiResponse.primaryDurationMs} fallbackMs=${aiResponse.fallbackDurationMs ?? "n/a"} totalMs=${aiResponse.totalDurationMs} requestChars=${parsedInput.data.originalRequest.length} requirementsCount=${processed.requirements.length} retriedValidation=${aiResponse.retriedValidation} retriedEvidence=${retriedEvidence}`
    );

    return NextResponse.json(
      {
        ok: true,
        model: aiResponse.modelUsed,
        meta: {
          provider: provider.providerName,
          modelUsed: aiResponse.modelUsed,
          fallbackUsed: aiResponse.fallbackUsed,
          retriedValidation: aiResponse.retriedValidation,
          primaryDurationMs: aiResponse.primaryDurationMs,
          fallbackDurationMs: aiResponse.fallbackDurationMs,
          totalDurationMs: aiResponse.totalDurationMs,
        },
        data: processed,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof AIProviderError) {
      console.warn(
        `[SpecTwin /api/analyse] status=${error.status} errorCategory=${error.code}`
      );
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: error.code,
            message: error.message,
            retryable: error.retryable,
          },
        },
        { status: error.status }
      );
    }

    console.error("[SpecTwin /api/analyse] status=500 errorCategory=INTERNAL_ERROR");
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected server error occurred during analysis.",
          retryable: true,
        },
      },
      { status: 500 }
    );
  }
}

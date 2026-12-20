import { NextResponse } from "next/server";
import { AIProviderError, getAIProvider } from "@/lib/ai/provider";
import { processAnalysisPayload } from "@/lib/pipeline/processAnalysis";
import { AnalyseRequestSchema } from "@/lib/schemas/analysis";

export const maxDuration = 60;

export async function POST(request: Request) {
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

    console.info(
      `[SpecTwin /api/analyse] provider=${provider.providerName} model=${aiResponse.modelUsed} fallbackUsed=${aiResponse.fallbackUsed} primaryMs=${aiResponse.primaryDurationMs} fallbackMs=${aiResponse.fallbackDurationMs ?? "n/a"} totalMs=${aiResponse.totalDurationMs} retriedValidation=${aiResponse.retriedValidation}`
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

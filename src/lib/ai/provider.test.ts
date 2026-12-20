import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/analyse/route";
import { AIProviderError, GoogleGeminiAdapter } from "./provider";

const VALID_PAYLOAD = {
  overview: "Online shopping platform with registration and order tracking.",
  objectives: ["Launch an online store"],
  requirements: [
    {
      description: "Users can register an account",
      sourceQuote: "Users should be able to register",
      classification: "CONFIRMED",
      category: "Functional",
      explanation: "Directly stated in the request.",
      confidence: "High",
    },
  ],
  ambiguities: [],
  contradictions: [],
  missingDecisions: [],
  clarificationQuestions: [],
  deliverables: [],
  technicalConstraints: [],
  assumptionsRequiringApproval: [],
};

function makeGeminiResponse(jsonPayload: unknown, status = 200): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify(jsonPayload) }],
          },
        },
      ],
    }),
    {
      status,
      headers: { "Content-Type": "application/json" },
    }
  );
}

describe("GoogleGeminiAdapter", () => {
  it("fails honestly with AI_NOT_CONFIGURED when GEMINI_API_KEY is missing", async () => {
    const adapter = new GoogleGeminiAdapter({ apiKey: "" });

    await expect(
      adapter.analyseRequest({
        projectName: "Test",
        originalRequest:
          "Build an e-commerce website with registration and checkout.",
      })
    ).rejects.toMatchObject({
      code: "AI_NOT_CONFIGURED",
      status: 503,
      retryable: false,
    });
  });

  it("parses a valid structured response from the primary model", async () => {
    const adapter = new GoogleGeminiAdapter({
      apiKey: "test-key",
      primaryModel: "gemini-3.8-flash",
      fallbackModel: "gemini-3.5-flash-lite",
      fetchImpl: async () => makeGeminiResponse(VALID_PAYLOAD),
    });

    const result = await adapter.analyseRequest({
      projectName: "Store",
      originalRequest:
        "Build an e-commerce website where users should be able to register.",
    });

    expect(result.modelUsed).toBe("gemini-3.8-flash");
    expect(result.fallbackUsed).toBe(false);
    expect(result.retriedValidation).toBe(false);
    expect(result.payload.requirements).toHaveLength(1);
  });

  it("retries once with corrective feedback when Zod validation fails", async () => {
    let calls = 0;
    const adapter = new GoogleGeminiAdapter({
      apiKey: "test-key",
      primaryModel: "gemini-3.8-flash",
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) {
          return makeGeminiResponse({ overview: "Missing requirements array" });
        }
        return makeGeminiResponse(VALID_PAYLOAD);
      },
    });

    const result = await adapter.analyseRequest({
      projectName: "Store",
      originalRequest:
        "Build an e-commerce website where users should be able to register.",
    });

    expect(calls).toBe(2);
    expect(result.retriedValidation).toBe(true);
  });

  it("falls back to secondary model when primary model is rate-limited", async () => {
    const calledUrls: string[] = [];
    const adapter = new GoogleGeminiAdapter({
      apiKey: "test-key",
      primaryModel: "gemini-3.8-flash",
      fallbackModel: "gemini-3.5-flash-lite",
      fetchImpl: async (input) => {
        const url = String(input);
        calledUrls.push(url);
        if (url.includes("gemini-3.8-flash")) {
          return new Response("Rate limited", { status: 429 });
        }
        return makeGeminiResponse(VALID_PAYLOAD);
      },
    });

    const result = await adapter.analyseRequest({
      projectName: "Store",
      originalRequest:
        "Build an e-commerce website where users should be able to register.",
    });

    expect(calledUrls).toHaveLength(2);
    expect(result.modelUsed).toBe("gemini-3.5-flash-lite");
    expect(result.fallbackUsed).toBe(true);
  });

  it("throws SCHEMA_VALIDATION_FAILED if retry also fails validation", async () => {
    const adapter = new GoogleGeminiAdapter({
      apiKey: "test-key",
      fetchImpl: async () => makeGeminiResponse({ overview: "Invalid" }),
    });

    await expect(
      adapter.analyseRequest({
        projectName: "Store",
        originalRequest:
          "Build an e-commerce website where users should be able to register.",
      })
    ).rejects.toBeInstanceOf(AIProviderError);
  });

  it("returns corrective requotes when requoteUnverifiedEvidence succeeds", async () => {
    const adapter = new GoogleGeminiAdapter({
      apiKey: "test-key",
      fetchImpl: async () =>
        makeGeminiResponse({
          requotes: [{ index: 0, sourceQuote: "Users should be able to register" }],
        }),
    });

    const requotes = await adapter.requoteUnverifiedEvidence({
      originalRequest: "Users should be able to register.",
      failingItems: [
        {
          index: 0,
          description: "User registration",
          currentQuote: "Paraphrased registration",
        },
      ],
    });

    expect(requotes).toEqual([
      { index: 0, sourceQuote: "Users should be able to register" },
    ]);
  });

  it("returns empty array when corrective requote fails or returns invalid JSON", async () => {
    const adapter = new GoogleGeminiAdapter({
      apiKey: "test-key",
      fetchImpl: async () => new Response("Server error", { status: 500 }),
    });

    const requotes = await adapter.requoteUnverifiedEvidence({
      originalRequest: "Users should be able to register.",
      failingItems: [
        {
          index: 0,
          description: "User registration",
          currentQuote: "Paraphrased registration",
        },
      ],
    });

    expect(requotes).toEqual([]);
  });

  it("falls through to fallback model when primary times out", async () => {
    const calledUrls: string[] = [];
    const adapter = new GoogleGeminiAdapter({
      apiKey: "test-key",
      primaryModel: "gemini-3.5-flash-lite",
      fallbackModel: "gemini-3.8-flash",
      timeoutMs: 2000,
      totalBudgetMs: 10000,
      fetchImpl: async (input) => {
        const url = String(input);
        calledUrls.push(url);
        if (url.includes("gemini-3.5-flash-lite")) {
          const err = new Error("Aborted");
          err.name = "TimeoutError";
          throw err;
        }
        return makeGeminiResponse(VALID_PAYLOAD);
      },
    });

    const result = await adapter.analyseRequest({
      projectName: "Store",
      originalRequest:
        "Build an e-commerce website where users should be able to register.",
    });

    expect(calledUrls).toHaveLength(2);
    expect(result.modelUsed).toBe("gemini-3.8-flash");
    expect(result.fallbackUsed).toBe(true);
  });

  it("falls through to fallback model when primary returns 503", async () => {
    const calledUrls: string[] = [];
    const adapter = new GoogleGeminiAdapter({
      apiKey: "test-key",
      primaryModel: "gemini-3.5-flash-lite",
      fallbackModel: "gemini-3.8-flash",
      timeoutMs: 2000,
      totalBudgetMs: 10000,
      fetchImpl: async (input) => {
        const url = String(input);
        calledUrls.push(url);
        if (url.includes("gemini-3.5-flash-lite")) {
          return new Response("Unavailable", { status: 503 });
        }
        return makeGeminiResponse(VALID_PAYLOAD);
      },
    });

    const result = await adapter.analyseRequest({
      projectName: "Store",
      originalRequest:
        "Build an e-commerce website where users should be able to register.",
    });

    expect(calledUrls).toHaveLength(2);
    expect(result.modelUsed).toBe("gemini-3.8-flash");
    expect(result.fallbackUsed).toBe(true);
  });

  it("retries the full primary->fallback chain once when both fail, then succeeds or errors honestly", async () => {
    let attempts = 0;
    const adapterRecover = new GoogleGeminiAdapter({
      apiKey: "test-key",
      primaryModel: "gemini-3.5-flash-lite",
      fallbackModel: "gemini-3.8-flash",
      timeoutMs: 2000,
      totalBudgetMs: 15000,
      fetchImpl: async () => {
        attempts += 1;
        // First chain (attempts 1 & 2) both return 503; retry chain succeeds on attempt 3
        if (attempts <= 2) {
          return new Response("Unavailable", { status: 503 });
        }
        return makeGeminiResponse(VALID_PAYLOAD);
      },
    });

    const recovered = await adapterRecover.analyseRequest({
      projectName: "Store",
      originalRequest:
        "Build an e-commerce website where users should be able to register.",
    });
    expect(attempts).toBe(3);
    expect(recovered.modelUsed).toBe("gemini-3.5-flash-lite");

    let failAttempts = 0;
    const adapterFail = new GoogleGeminiAdapter({
      apiKey: "test-key",
      primaryModel: "gemini-3.5-flash-lite",
      fallbackModel: "gemini-3.8-flash",
      timeoutMs: 2000,
      totalBudgetMs: 15000,
      fetchImpl: async () => {
        failAttempts += 1;
        return new Response("Unavailable", { status: 503 });
      },
    });

    await expect(
      adapterFail.analyseRequest({
        projectName: "Store",
        originalRequest:
          "Build an e-commerce website where users should be able to register.",
      })
    ).rejects.toMatchObject({
      code: "AI_PROVIDER_ERROR",
      retryable: true,
    });
    expect(failAttempts).toBe(4);
  });
});

describe("POST /api/analyse", () => {
  it("returns 400 on invalid JSON", async () => {
    const req = new Request("http://localhost/api/analyse", {
      method: "POST",
      body: "{not-json",
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 on short input", async () => {
    const req = new Request("http://localhost/api/analyse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectName: "Demo",
        originalRequest: "Too short",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 503 when GEMINI_API_KEY is not configured", async () => {
    const previousKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      const req = new Request("http://localhost/api/analyse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: "Demo",
          originalRequest:
            "Build a modern online shopping website with user registration.",
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(503);
      const body = (await res.json()) as { ok: boolean; error: { code: string } };
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe("AI_NOT_CONFIGURED");
    } finally {
      if (previousKey !== undefined) {
        process.env.GEMINI_API_KEY = previousKey;
      }
    }
  });
});

import fs from "node:fs";
import path from "node:path";

const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

const BASE_URL = process.env.SPECTWIN_SMOKE_URL || "http://localhost:3000";
const ACCEPTANCE_REQUEST =
  "Build a modern online shopping website. Users should be able to register, browse products, purchase items and track orders. Payments must be secure. The website should be fast and mobile-friendly. Deliver it ASAP.";

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY is not set in environment or .env.local.");
    process.exit(1);
  }

  const start = Date.now();
  const response = await fetch(`${BASE_URL}/api/analyse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      projectName: "Live Smoke Test",
      originalRequest: ACCEPTANCE_REQUEST,
    }),
  });

  const durationMs = Date.now() - start;
  const json = await response.json();

  if (!response.ok || !json.ok) {
    console.error("Live smoke test failed:", {
      httpStatus: response.status,
      durationMs,
      error: json.error,
    });
    process.exit(1);
  }

  const reqs = json.data?.requirements ?? [];
  const nonMissing = reqs.filter((r) => r.classification !== "MISSING");
  const verifiedNonMissing = nonMissing.filter((r) => r.evidenceVerified).length;

  console.log("Live smoke test passed:", {
    httpStatus: response.status,
    model: json.model || json.meta?.modelUsed,
    fallbackUsed: json.meta?.fallbackUsed,
    durationMs,
    totalRequirements: reqs.length,
    verifiedNonMissing: `${verifiedNonMissing}/${nonMissing.length}`,
  });
}

main().catch((err) => {
  console.error("Live smoke test error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});

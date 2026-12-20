import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
  resetRateLimiterForTests,
} from "./rateLimit";

describe("rateLimit", () => {
  beforeEach(() => {
    resetRateLimiterForTests();
  });

  it("allows up to 10 requests per IP within 10 minutes and blocks the 11th", () => {
    const start = 1_700_000_000_000;
    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
      const res = checkRateLimit("203.0.113.10", start + i * 1000);
      expect(res.allowed).toBe(true);
      expect(res.remaining).toBe(RATE_LIMIT_MAX_REQUESTS - i - 1);
    }

    const blocked = checkRateLimit("203.0.113.10", start + 20_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Separate IP is unaffected
    const otherIp = checkRateLimit("203.0.113.11", start + 20_000);
    expect(otherIp.allowed).toBe(true);

    // Window expires after 10 minutes
    const afterWindow = checkRateLimit(
      "203.0.113.10",
      start + RATE_LIMIT_WINDOW_MS + 1000
    );
    expect(afterWindow.allowed).toBe(true);
  });

  it("ignores untrusted x-forwarded-for when trusted proxy headers are absent", () => {
    const req = new Request("http://localhost/api/analyse", {
      headers: { "x-forwarded-for": "1.2.3.4" },
    });
    expect(getClientIp(req)).toBe("127.0.0.1");

    const vercelReq = new Request("http://localhost/api/analyse", {
      headers: { "x-vercel-forwarded-for": "198.51.100.5, 10.0.0.1" },
    });
    expect(getClientIp(vercelReq)).toBe("198.51.100.5");
  });
});

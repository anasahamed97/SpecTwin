/**
 * Best-effort in-memory per-IP rate limiter (10 requests per 10 minutes).
 *
 * Serverless limitation: In-memory state is per-instance and does not persist
 * across Vercel serverless cold starts or multiple concurrent instances.
 * For strict distributed enforcement, replace with a shared store (e.g. Redis).
 */
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const RATE_LIMIT_MAX_REQUESTS = 10;

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Extracts a client IP using Vercel's edge-set header or x-real-ip.
 * Avoids trusting arbitrary client-supplied x-forwarded-for chains when
 * no trusted proxy header is present.
 */
export function getClientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) {
    return vercelIp.split(",")[0].trim() || "unknown";
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim() || "unknown";
  }
  return "127.0.0.1";
}

export function checkRateLimit(
  ip: string,
  nowMs: number = Date.now()
): RateLimitResult {
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;
  const bucket = buckets.get(ip) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = bucket.timestamps[0];
    const retryAfterMs = Math.max(1000, oldest + RATE_LIMIT_WINDOW_MS - nowMs);
    buckets.set(ip, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  bucket.timestamps.push(nowMs);
  buckets.set(ip, bucket);

  return {
    allowed: true,
    remaining: RATE_LIMIT_MAX_REQUESTS - bucket.timestamps.length,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimiterForTests(): void {
  buckets.clear();
}

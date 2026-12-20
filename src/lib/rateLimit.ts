/**
 * Best-effort in-memory per-IP rate limiter (default: 30 requests per 10 minutes).
 * Configurable via `RATE_LIMIT_MAX_REQUESTS` environment variable.
 *
 * Serverless limitation: In-memory state is per-instance and does not persist
 * across Vercel serverless cold starts or multiple concurrent instances.
 * For strict distributed enforcement, replace with a shared store (e.g. Redis).
 */
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const DEFAULT_RATE_LIMIT_MAX_REQUESTS = 30;
export const RATE_LIMIT_MAX_REQUESTS = DEFAULT_RATE_LIMIT_MAX_REQUESTS;

export function getRateLimitMaxRequests(): number {
  const raw = process.env.RATE_LIMIT_MAX_REQUESTS;
  if (!raw) return DEFAULT_RATE_LIMIT_MAX_REQUESTS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return DEFAULT_RATE_LIMIT_MAX_REQUESTS;
  }
  return parsed;
}

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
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
  nowMs: number = Date.now(),
  maxRequests: number = getRateLimitMaxRequests()
): RateLimitResult {
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;
  const bucket = buckets.get(ip) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0];
    const retryAfterMs = Math.max(1000, oldest + RATE_LIMIT_WINDOW_MS - nowMs);
    buckets.set(ip, bucket);
    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  bucket.timestamps.push(nowMs);
  buckets.set(ip, bucket);

  return {
    allowed: true,
    limit: maxRequests,
    remaining: maxRequests - bucket.timestamps.length,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimiterForTests(): void {
  buckets.clear();
}

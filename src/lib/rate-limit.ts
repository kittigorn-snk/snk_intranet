type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

/**
 * Simple in-memory IP rate limiter (single Node process).
 * Suitable for a small intranet deployment.
 */
export function checkRateLimit(
  key: string,
  {
    limit = 20,
    windowMs = 15 * 60 * 1000,
  }: { limit?: number; windowMs?: number } = {},
) {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true as const, remaining: limit - 1, retryAfterSec: 0 };
  }

  if (current.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    return { allowed: false as const, remaining: 0, retryAfterSec };
  }

  current.count += 1;
  return {
    allowed: true as const,
    remaining: Math.max(0, limit - current.count),
    retryAfterSec: 0,
  };
}

/**
 * Prefer real peer headers from a trusted reverse proxy only.
 * Set TRUST_PROXY=true when nginx/Caddy overwrites X-Forwarded-For.
 */
export function getClientIp(request: Request) {
  const trustProxy = process.env.TRUST_PROXY === "true";

  if (trustProxy) {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
      // Right-most / first depending on proxy; use first hop set by trusted proxy.
      return forwarded.split(",")[0]?.trim() || "unknown";
    }
    const realIp = request.headers.get("x-real-ip");
    if (realIp) return realIp.trim();
  }

  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}

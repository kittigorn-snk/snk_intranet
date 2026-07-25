type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

export function checkRateLimit(
  key: string,
  options: { limit: number; windowMs: number },
) {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs });
    return { allowed: true as const, remaining: options.limit - 1, retryAfterSec: 0 };
  }

  if (existing.count >= options.limit) {
    return {
      allowed: false as const,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  buckets.set(key, existing);
  return {
    allowed: true as const,
    remaining: options.limit - existing.count,
    retryAfterSec: 0,
  };
}

/**
 * Resolve client IP for allowlists / rate limits.
 *
 * Only trust X-Forwarded-For / X-Real-IP / CF-Connecting-IP when
 * TRUST_PROXY=true (deployment behind nginx/Caddy that overwrites them).
 * Otherwise never trust client-supplied headers (spoofable).
 */
export function getClientIp(request: Request) {
  const trustProxy = process.env.TRUST_PROXY === "true";

  if (trustProxy) {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
      return forwarded.split(",")[0]?.trim() || "unknown";
    }
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
    const cfIp = request.headers.get("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;
  }

  // Platform-provided IP when available (e.g. some Next runtimes).
  const platformIp = (request as Request & { ip?: string }).ip?.trim();
  if (platformIp) return platformIp;

  return "unknown";
}

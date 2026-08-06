import { NextRequest, NextResponse } from "next/server";

const ADMIN_SESSION_COOKIE = "snk_admin_session";

function parseAllowlist() {
  return (process.env.ADMIN_IP_ALLOWLIST || "")
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Only trust forwarded IP headers when TRUST_PROXY=true.
 * Never trust client-supplied X-Real-IP / CF-Connecting-IP otherwise.
 */
function clientIp(request: NextRequest) {
  const trustProxy = process.env.TRUST_PROXY === "true";
  if (trustProxy) {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
    return (
      request.headers.get("x-real-ip")?.trim() ||
      request.headers.get("cf-connecting-ip")?.trim() ||
      "unknown"
    );
  }
  // Some runtimes attach a non-spoofable IP; not on all NextRequest typings.
  const platformIp = (request as NextRequest & { ip?: string }).ip?.trim();
  return platformIp || "unknown";
}

function isPublicAdminPath(path: string) {
  return (
    path === "/admin/login" ||
    path.startsWith("/admin/invite/")
  );
}

function isExemptApiPath(path: string) {
  return (
    path.startsWith("/api/cron/") ||
    path === "/api/health" ||
    path.startsWith("/api/agents/heartbeat") ||
    path.startsWith("/api/auth/login") ||
    path.startsWith("/api/auth/sso") ||
    path.startsWith("/api/invites/")
  );
}

/**
 * Surfaces that require ADMIN_IP_ALLOWLIST when configured:
 * - /admin/* (except login/invite)
 * - any /api/* call that carries an admin session cookie
 *   (covers content mutations, audit, chat admin, totp, etc.)
 */
function requiresAdminIpAllowlist(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (path.startsWith("/admin") && !isPublicAdminPath(path)) {
    return true;
  }

  if (!path.startsWith("/api/") || isExemptApiPath(path)) {
    return false;
  }

  return request.cookies.has(ADMIN_SESSION_COOKIE);
}

function withSecurityHeaders(response: NextResponse) {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  response.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "frame-src 'self' https://www.youtube.com https://player.vimeo.com",
      "connect-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
    ].join("; "),
  );
  if (process.env.FORCE_HTTPS === "true" || process.env.NODE_ENV === "production") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }
  return response;
}

export function middleware(request: NextRequest) {
  const forceHttps = process.env.FORCE_HTTPS === "true";
  const isProd = process.env.NODE_ENV === "production";
  const host = request.headers.get("host") || request.nextUrl.host;
  const isLocal =
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("0.0.0.0");

  if ((forceHttps || isProd) && !isLocal) {
    const proto = request.headers.get("x-forwarded-proto");
    if (proto === "http" || (!proto && forceHttps)) {
      const url = request.nextUrl.clone();
      url.protocol = "https:";
      return withSecurityHeaders(NextResponse.redirect(url, 308));
    }
  }

  if (requiresAdminIpAllowlist(request)) {
    const allowlist = parseAllowlist();
    if (allowlist.length > 0) {
      const ip = clientIp(request);
      const allowed =
        allowlist.includes(ip) ||
        (ip.startsWith("::ffff:") && allowlist.includes(ip.slice(7)));
      if (!allowed) {
        return withSecurityHeaders(
          NextResponse.json(
            { error: "Access denied from this IP address" },
            { status: 403 },
          ),
        );
      }
    }
  }

  return withSecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/).*)"],
};

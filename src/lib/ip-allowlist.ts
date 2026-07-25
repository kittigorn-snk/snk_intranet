import { getClientIp } from "@/lib/rate-limit";

function parseAllowlist() {
  const raw = process.env.ADMIN_IP_ALLOWLIST || "";
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isIpAllowedForAdmin(request: Request) {
  const allowlist = parseAllowlist();
  if (allowlist.length === 0) return true;
  const ip = getClientIp(request);
  if (allowlist.includes(ip)) return true;
  // Allow IPv4-mapped IPv6
  if (ip.startsWith("::ffff:") && allowlist.includes(ip.slice(7))) return true;
  return false;
}

export function adminIpForbiddenResponse() {
  return Response.json(
    { error: "Access denied from this IP address" },
    { status: 403 },
  );
}

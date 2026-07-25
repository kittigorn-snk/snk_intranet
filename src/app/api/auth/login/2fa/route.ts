import { completeTwoFactorLogin, createSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { isPasswordExpired } from "@/lib/password-history";
import { notifyAdminLogin } from "@/lib/notify";
import { getPendingRequestCounts } from "@/lib/pending";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString } from "@/lib/validators";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`login2fa:${ip}`, { limit: 30, windowMs: 15 * 60 * 1000 });
  if (!rate.allowed) {
    return Response.json({ error: "Too many attempts" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const code = body?.code;
  if (!isNonEmptyString(code, 12)) {
    return Response.json({ error: "Authentication code is required" }, { status: 400 });
  }

  const result = await completeTwoFactorLogin(code);
  if (!result.ok || result.needs2fa) {
    return Response.json(
      { error: result.ok ? "2FA required" : result.error },
      { status: result.ok ? 401 : result.status },
    );
  }

  const ua = request.headers.get("user-agent") || undefined;
  await createSession(result.user, { ip, userAgent: ua });
  await prisma.user.update({
    where: { id: result.user.userId },
    data: { lastLoginIp: ip.slice(0, 80) },
  });

  const dbUser = await prisma.user.findUnique({
    where: { id: result.user.userId },
    select: { mustChangePassword: true, passwordChangedAt: true },
  });

  const mustChangePassword =
    !!dbUser?.mustChangePassword || isPasswordExpired(dbUser?.passwordChangedAt);

  void writeAuditLog({
    actor: result.user,
    action: "auth.login.2fa",
    entity: "User",
    entityId: result.user.userId,
    summary: `2FA login success: ${result.user.username}`,
    ip,
  });

  void notifyAdminLogin({
    userId: result.user.userId,
    username: result.user.username,
    ip,
  });

  const pending = await getPendingRequestCounts();

  return Response.json({
    ok: true,
    user: {
      username: result.user.username,
      role: result.user.role,
      mustChangePassword,
    },
    pending,
  });
}

import { createSession, requireAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { hashAndPreparePasswordUpdate } from "@/lib/password-history";
import { validatePasswordStrength } from "@/lib/password-policy";
import { getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString } from "@/lib/validators";

export async function POST(request: Request) {
  const auth = await requireAdmin({
    allowPasswordChangePending: true,
    allowTotpSetupPending: true,
    permission: "account.self",
  });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const currentPassword = body?.currentPassword;
  const newPassword = body?.newPassword;

  if (!isNonEmptyString(currentPassword, 200) || !isNonEmptyString(newPassword, 200)) {
    return Response.json({ error: "Current and new password are required" }, { status: 400 });
  }

  const strengthError = validatePasswordStrength(newPassword);
  if (strengthError) {
    return Response.json({ error: strengthError }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: auth.session.userId } });
  if (!user || !user.isActive) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const matches = await verifyPassword(currentPassword, user.passwordHash);
  if (!matches) {
    return Response.json({ error: "Current password is incorrect" }, { status: 400 });
  }

  const prepared = await hashAndPreparePasswordUpdate(
    user.id,
    newPassword,
    user.passwordHash,
  );
  if ("error" in prepared && prepared.error) {
    return Response.json({ error: prepared.error }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: prepared.data!,
  });

  const refreshed = await prisma.user.findUnique({
    where: { id: user.id },
    select: { sessionVersion: true, role: true, username: true },
  });

  if (refreshed) {
    await createSession(
      {
        userId: user.id,
        username: refreshed.username,
        role: refreshed.role,
        sessionVersion: refreshed.sessionVersion,
      },
      {
        ip: getClientIp(request),
        userAgent: request.headers.get("user-agent") || undefined,
      },
    );
  }

  void writeAuditLog({
    actor: auth.session,
    action: "password.change",
    entity: "User",
    entityId: user.id,
    summary: `Password changed for ${user.username}`,
    ip: getClientIp(request),
  });

  return Response.json({ ok: true });
}

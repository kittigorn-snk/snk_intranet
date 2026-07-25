import { bumpSessionVersion, createSession, requireAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { validatePasswordStrength } from "@/lib/password-policy";
import { getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString } from "@/lib/validators";

export async function POST(request: Request) {
  const auth = await requireAdmin({
    allowPasswordChangePending: true,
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

  if (currentPassword === newPassword) {
    return Response.json(
      { error: "New password must be different from the current password" },
      { status: 400 },
    );
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(newPassword),
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
      sessionVersion: { increment: 1 },
    },
  });

  const refreshed = await prisma.user.findUnique({
    where: { id: user.id },
    select: { sessionVersion: true, role: true, username: true },
  });

  if (refreshed) {
    await createSession({
      userId: user.id,
      username: refreshed.username,
      role: refreshed.role,
      sessionVersion: refreshed.sessionVersion,
    });
  } else {
    await bumpSessionVersion(user.id);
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

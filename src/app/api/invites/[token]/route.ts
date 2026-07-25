import { hashInviteToken } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { isValidUsername, validatePasswordStrength } from "@/lib/password-policy";
import { isStaffRole } from "@/lib/permissions";
import { notifySuperadminsUserEvent } from "@/lib/notify";
import { getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString } from "@/lib/validators";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const tokenHash = hashInviteToken(token);
  const invite = await prisma.adminInvite.findUnique({ where: { tokenHash } });

  if (!invite || invite.usedAt || invite.expiresAt.getTime() < Date.now()) {
    return Response.json({ error: "Invite is invalid or expired" }, { status: 404 });
  }

  return Response.json({
    username: invite.username,
    email: invite.email,
    displayName: invite.displayName,
    role: invite.role,
    department: invite.department,
    expiresAt: invite.expiresAt,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const tokenHash = hashInviteToken(token);
  const invite = await prisma.adminInvite.findUnique({ where: { tokenHash } });

  if (!invite || invite.usedAt || invite.expiresAt.getTime() < Date.now()) {
    return Response.json({ error: "Invite is invalid or expired" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const password = body?.password;
  if (!isNonEmptyString(password, 200)) {
    return Response.json({ error: "Password is required" }, { status: 400 });
  }
  const strengthError = validatePasswordStrength(password);
  if (strengthError) {
    return Response.json({ error: strengthError }, { status: 400 });
  }
  if (!isValidUsername(invite.username) || !isStaffRole(invite.role)) {
    return Response.json({ error: "Invalid invite data" }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({
    where: { username: invite.username },
  });
  if (existing) {
    return Response.json({ error: "Username already exists" }, { status: 409 });
  }

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        username: invite.username,
        passwordHash: await hashPassword(password),
        displayName: invite.displayName,
        role: invite.role,
        department: invite.department,
        email: invite.email,
        expiresAt: invite.accountExpiresAt,
        extraPermissions: invite.extraPermissions,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
        isActive: true,
      },
    });
    await tx.adminInvite.update({
      where: { id: invite.id },
      data: { usedAt: new Date() },
    });
    return created;
  });

  void writeAuditLog({
    actor: {
      userId: user.id,
      username: user.username,
      role: user.role,
      sessionVersion: user.sessionVersion,
    },
    action: "user.invite.accept",
    entity: "User",
    entityId: user.id,
    summary: `Accepted invite for ${user.username}`,
    ip: getClientIp(request),
  });

  void notifySuperadminsUserEvent({
    title: "ผู้ดูแลตอบรับคำเชิญ",
    summary: `${user.username} (${user.role}) ตั้งรหัสผ่านและเปิดใช้งานแล้ว`,
    path: `/admin/users/${user.id}`,
  });

  return Response.json({ ok: true, username: user.username });
}

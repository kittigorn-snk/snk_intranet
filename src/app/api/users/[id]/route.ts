import { requireAdmin, revokeSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { canManageUser } from "@/lib/role-policy";
import { getClientIp } from "@/lib/rate-limit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      department: true,
      email: true,
      isActive: true,
      mustChangePassword: true,
      failedLoginAttempts: true,
      lockedUntil: true,
      lastLoginAt: true,
      lastLoginIp: true,
      expiresAt: true,
      passwordChangedAt: true,
      totpEnabled: true,
      extraPermissions: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  const [sessions, audit, groups, sso] = await Promise.all([
    prisma.adminSession.findMany({
      where: { userId: id, revokedAt: null },
      orderBy: { lastSeenAt: "desc" },
      take: 20,
    }),
    prisma.auditLog.findMany({
      where: {
        OR: [{ actorId: id }, { entity: "User", entityId: id }],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.adminGroupMember.findMany({
      where: { userId: id },
      include: { group: true },
    }),
    prisma.userSsoIdentity.findMany({ where: { userId: id } }),
  ]);

  return Response.json({
    user: {
      ...user,
      lockedUntil: user.lockedUntil?.toISOString() || null,
      lastLoginAt: user.lastLoginAt?.toISOString() || null,
      expiresAt: user.expiresAt?.toISOString() || null,
      passwordChangedAt: user.passwordChangedAt?.toISOString() || null,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    },
    sessions: sessions.map((s) => ({
      id: s.id,
      ip: s.ip,
      userAgent: s.userAgent,
      createdAt: s.createdAt.toISOString(),
      lastSeenAt: s.lastSeenAt.toISOString(),
    })),
    audit: audit.map((a) => ({
      id: a.id,
      action: a.action,
      summary: a.summary,
      actorName: a.actorName,
      ip: a.ip,
      createdAt: a.createdAt.toISOString(),
    })),
    groups: groups.map((g) => ({
      id: g.group.id,
      name: g.group.name,
    })),
    sso: sso.map((s) => ({
      id: s.id,
      provider: s.provider,
      email: s.email,
      createdAt: s.createdAt.toISOString(),
    })),
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const sessionId = body?.sessionId;
  if (typeof sessionId !== "string" || !sessionId) {
    return Response.json({ error: "sessionId required" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }
  if (
    !canManageUser(auth.session.role, target.role, auth.session.userId, target.id)
  ) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  await revokeSession(sessionId, id);
  void writeAuditLog({
    actor: auth.session,
    action: "user.session.revoke",
    entity: "AdminSession",
    entityId: sessionId,
    summary: `Revoked session for ${target.username}`,
    ip: getClientIp(request),
  });

  return Response.json({ ok: true });
}

import { redirect } from "next/navigation";
import { AdminUserDetail } from "@/components/admin/AdminUserDetail";
import { getSession, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) redirect("/");

  const { id } = await params;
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

  if (!user) redirect("/admin/users");

  const [sessions, audit, groups, allGroups, sso] = await Promise.all([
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
    prisma.adminGroup.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.userSsoIdentity.findMany({ where: { userId: id } }),
  ]);

  return (
    <AdminUserDetail
      actorRole={auth.session.role}
      currentUserId={session.userId}
      availableGroups={allGroups}
      detail={{
        user: {
          ...user,
          lastLoginAt: user.lastLoginAt?.toISOString() || null,
          expiresAt: user.expiresAt?.toISOString() || null,
          passwordChangedAt: user.passwordChangedAt?.toISOString() || null,
          createdAt: user.createdAt.toISOString(),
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
        groups: groups.map((g) => ({ id: g.group.id, name: g.group.name })),
        sso: sso.map((s) => ({
          id: s.id,
          provider: s.provider,
          email: s.email,
          createdAt: s.createdAt.toISOString(),
        })),
      }}
    />
  );
}

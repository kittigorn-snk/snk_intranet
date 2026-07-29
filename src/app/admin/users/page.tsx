import { redirect } from "next/navigation";
import { UsersManager } from "@/components/admin/UsersManager";
import { getSession, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) redirect("/");

  const [users, groups, memberships] = await Promise.all([
    prisma.user.findMany({
      orderBy: { username: "asc" },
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
        expiresAt: true,
        totpEnabled: true,
        createdAt: true,
      },
    }),
    prisma.adminGroup.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.adminGroupMember.findMany({
      select: { userId: true, groupId: true },
    }),
  ]);

  const groupIdsByUser = new Map<string, string[]>();
  for (const m of memberships) {
    const list = groupIdsByUser.get(m.userId) || [];
    list.push(m.groupId);
    groupIdsByUser.set(m.userId, list);
  }

  return (
    <UsersManager
      currentUserId={session.userId}
      actorRole={auth.session.role}
      groups={groups}
      users={users.map((user) => ({
        ...user,
        groupIds: groupIdsByUser.get(user.id) || [],
        lockedUntil: user.lockedUntil?.toISOString() || null,
        lastLoginAt: user.lastLoginAt?.toISOString() || null,
        expiresAt: user.expiresAt?.toISOString() || null,
        createdAt: user.createdAt.toISOString(),
      }))}
    />
  );
}

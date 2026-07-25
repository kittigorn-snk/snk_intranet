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

  const users = await prisma.user.findMany({
    orderBy: { username: "asc" },
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      department: true,
      isActive: true,
      mustChangePassword: true,
      failedLoginAttempts: true,
      lockedUntil: true,
      lastLoginAt: true,
      expiresAt: true,
      totpEnabled: true,
      createdAt: true,
    },
  });

  return (
    <UsersManager
      currentUserId={session.userId}
      actorRole={auth.session.role}
      users={users.map((user) => ({
        ...user,
        lockedUntil: user.lockedUntil?.toISOString() || null,
        lastLoginAt: user.lastLoginAt?.toISOString() || null,
        expiresAt: user.expiresAt?.toISOString() || null,
        createdAt: user.createdAt.toISOString(),
      }))}
    />
  );
}

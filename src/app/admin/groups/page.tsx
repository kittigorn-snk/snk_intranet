import { redirect } from "next/navigation";
import { AdminGroupsManager } from "@/components/admin/AdminGroupsManager";
import { getSession, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminGroupsPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) redirect("/");

  const [groups, users] = await Promise.all([
    prisma.adminGroup.findMany({
      orderBy: { name: "asc" },
      include: { members: true },
    }),
    prisma.user.findMany({
      orderBy: { username: "asc" },
      select: { id: true, username: true, displayName: true },
    }),
  ]);

  return (
    <AdminGroupsManager
      users={users}
      groups={groups.map((g) => ({
        id: g.id,
        name: g.name,
        description: g.description,
        memberCount: g.members.length,
        memberIds: g.members.map((m) => m.userId),
        createdAt: g.createdAt.toISOString(),
      }))}
    />
  );
}

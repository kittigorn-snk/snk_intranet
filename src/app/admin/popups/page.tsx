import { redirect } from "next/navigation";
import { PopupsManager } from "@/components/admin/PopupsManager";
import { getSession, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminPopupsPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const auth = await requireAdmin({ permission: "content.popups" });
  if (!auth.ok) redirect("/");

  const items = await prisma.popup.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <PopupsManager
      items={items.map((item) => ({
        ...item,
        startAt: item.startAt?.toISOString() || null,
        endAt: item.endAt?.toISOString() || null,
        createdAt: item.createdAt.toISOString(),
      }))}
    />
  );
}

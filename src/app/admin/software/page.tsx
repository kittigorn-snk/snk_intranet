import { redirect } from "next/navigation";
import { InventoryManager } from "@/components/admin/InventoryManager";
import { getSession, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminSoftwarePage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const auth = await requireAdmin({ permission: "inventory.software" });
  if (!auth.ok) redirect("/");

  const items = await prisma.softwareAsset.findMany({
    orderBy: [{ name: "asc" }],
  });

  return (
    <InventoryManager
      kind="software"
      items={items.map((item) => ({
        ...item,
        expiresAt: item.expiresAt
          ? item.expiresAt.toISOString().slice(0, 10)
          : null,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      }))}
    />
  );
}

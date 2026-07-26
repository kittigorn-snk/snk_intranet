import { redirect } from "next/navigation";
import { InventoryManager } from "@/components/admin/InventoryManager";
import { getSession, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminIotPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const auth = await requireAdmin({ permission: "inventory.iot" });
  if (!auth.ok) redirect("/");

  const items = await prisma.iotDevice.findMany({
    orderBy: [{ name: "asc" }],
  });

  return (
    <InventoryManager
      kind="iot"
      items={items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      }))}
    />
  );
}

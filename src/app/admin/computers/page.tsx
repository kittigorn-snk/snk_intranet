import { redirect } from "next/navigation";
import { InventoryManager } from "@/components/admin/InventoryManager";
import { getSession, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminComputersPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const auth = await requireAdmin({ permission: "inventory.computers" });
  if (!auth.ok) redirect("/");

  const items = await prisma.computerAsset.findMany({
    orderBy: [{ name: "asc" }],
  });

  return (
    <InventoryManager
      kind="computers"
      items={items.map((item) => ({
        ...item,
        purchaseDate: item.purchaseDate?.toISOString().slice(0, 10) ?? null,
        warrantyExpiry: item.warrantyExpiry?.toISOString().slice(0, 10) ?? null,
        lastRiskAssessedAt:
          item.lastRiskAssessedAt?.toISOString().slice(0, 10) ?? null,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      }))}
    />
  );
}

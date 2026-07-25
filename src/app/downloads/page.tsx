import { DownloadsManager } from "@/components/downloads/DownloadsManager";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DownloadsPage() {
  const [items, admin] = await Promise.all([
    prisma.downloadItem.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    isAdmin(),
  ]);

  return (
    <DownloadsManager
      isAdmin={admin}
      items={items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      }))}
    />
  );
}

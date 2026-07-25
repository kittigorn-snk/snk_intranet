import { WifiRequestBoard } from "@/components/wifi/WifiRequestBoard";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function WifiPage() {
  const admin = await isAdmin();
  const items = admin
    ? await prisma.wifiRequest.findMany({
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <WifiRequestBoard
      isAdmin={admin}
      items={items.map((item) => ({
        ...item,
        startDate: item.startDate.toISOString(),
        endDate: item.endDate?.toISOString() || null,
        createdAt: item.createdAt.toISOString(),
      }))}
    />
  );
}

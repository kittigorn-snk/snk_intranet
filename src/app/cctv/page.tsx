import { CctvRequestBoard } from "@/components/cctv/CctvRequestBoard";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function CctvPage() {
  const admin = await isAdmin();
  const items = admin
    ? await prisma.cctvRequest.findMany({
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <CctvRequestBoard
      isAdmin={admin}
      items={items.map((item) => ({
        ...item,
        startAt: item.startAt.toISOString(),
        endAt: item.endAt.toISOString(),
        createdAt: item.createdAt.toISOString(),
      }))}
    />
  );
}

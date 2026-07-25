import { AnnouncementsManager } from "@/components/announcements/AnnouncementsManager";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const [announcements, admin] = await Promise.all([
    prisma.announcement.findMany({
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
    }),
    isAdmin(),
  ]);

  return (
    <AnnouncementsManager
      announcements={announcements.map((item) => ({
        ...item,
        publishedAt: item.publishedAt.toISOString(),
      }))}
      isAdmin={admin}
    />
  );
}

import { HomeContent } from "@/components/home/HomeContent";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getNoticeBoardSetting } from "@/lib/notice-board";
import { getPendingRequestCounts } from "@/lib/pending";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const admin = await isAdmin();

  const [recent, pending, noticeSetting] = await Promise.all([
    prisma.announcement.findMany({
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
      take: 3,
    }),
    admin ? getPendingRequestCounts() : Promise.resolve(null),
    getNoticeBoardSetting(),
  ]);

  return (
    <HomeContent
      isAdmin={admin}
      pending={pending}
      noticeSetting={noticeSetting.enabled ? noticeSetting : null}
      announcements={recent.map((item) => ({
        ...item,
        publishedAt: item.publishedAt.toISOString(),
      }))}
    />
  );
}

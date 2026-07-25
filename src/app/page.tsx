import { HomeContent } from "@/components/home/HomeContent";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPendingRequestCounts } from "@/lib/pending";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const admin = await isAdmin();
  const [recent, pending] = await Promise.all([
    prisma.announcement.findMany({
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
      take: 3,
    }),
    admin ? getPendingRequestCounts() : Promise.resolve(null),
  ]);

  return (
    <HomeContent
      isAdmin={admin}
      pending={pending}
      announcements={recent.map((item) => ({
        ...item,
        publishedAt: item.publishedAt.toISOString(),
      }))}
    />
  );
}

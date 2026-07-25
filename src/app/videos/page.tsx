import { VideosManager } from "@/components/videos/VideosManager";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function VideosPage() {
  const [videos, admin] = await Promise.all([
    prisma.videoTutorial.findMany({
      orderBy: [{ software: "asc" }, { title: "asc" }],
    }),
    isAdmin(),
  ]);

  return <VideosManager videos={videos} isAdmin={admin} />;
}

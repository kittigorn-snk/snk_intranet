import { FeedbackBoard } from "@/components/feedback/FeedbackBoard";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function FeedbackPage() {
  const admin = await isAdmin();
  const items = admin
    ? await prisma.feedback.findMany({
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <FeedbackBoard
      isAdmin={admin}
      items={items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      }))}
    />
  );
}

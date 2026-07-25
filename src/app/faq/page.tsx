import { FaqBoard } from "@/components/faq/FaqBoard";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function FaqPage() {
  const admin = await isAdmin();
  const items = await prisma.faqItem.findMany({
    where: admin ? undefined : { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return <FaqBoard items={items} isAdmin={admin} />;
}

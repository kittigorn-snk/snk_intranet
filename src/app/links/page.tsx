import { LinksManager } from "@/components/links/LinksManager";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function LinksPage() {
  const [links, admin] = await Promise.all([
    prisma.link.findMany({
      orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { title: "asc" }],
    }),
    isAdmin(),
  ]);

  return <LinksManager links={links} isAdmin={admin} />;
}

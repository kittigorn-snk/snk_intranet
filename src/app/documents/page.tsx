import { DocumentsManager } from "@/components/documents/DocumentsManager";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const [documents, admin] = await Promise.all([
    prisma.document.findMany({ orderBy: { createdAt: "desc" } }),
    isAdmin(),
  ]);

  return (
    <DocumentsManager
      documents={documents.map((doc) => ({
        ...doc,
        createdAt: doc.createdAt.toISOString(),
      }))}
      isAdmin={admin}
    />
  );
}

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireAdmin({ permission: "audit.read" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const take = Math.min(200, Math.max(1, Number(searchParams.get("limit")) || 100));

  const items = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take,
  });

  return Response.json(items);
}

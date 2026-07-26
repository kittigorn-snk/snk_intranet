import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isNonEmptyString } from "@/lib/validators";

type Direction = "up" | "down";

function isDirection(value: unknown): value is Direction {
  return value === "up" || value === "down";
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "content.links" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!isNonEmptyString(body?.id, 100) || !isDirection(body?.direction)) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const link = await prisma.link.findUnique({ where: { id: body.id } });
  if (!link) {
    return Response.json({ error: "Link not found" }, { status: 404 });
  }

  const siblings = await prisma.link.findMany({
    where: { category: link.category },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }, { id: "asc" }],
  });

  const index = siblings.findIndex((item) => item.id === link.id);
  if (index < 0) {
    return Response.json({ error: "Link not found" }, { status: 404 });
  }

  const targetIndex = body.direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= siblings.length) {
    return Response.json({ ok: true, moved: false });
  }

  const ordered = [...siblings];
  const [moved] = ordered.splice(index, 1);
  ordered.splice(targetIndex, 0, moved);

  const current = siblings[index]!;
  const neighbor = siblings[targetIndex]!;
  const needsNormalize = current.sortOrder === neighbor.sortOrder;

  await prisma.$transaction(
    needsNormalize
      ? ordered.map((item, sortOrder) =>
          prisma.link.update({
            where: { id: item.id },
            data: { sortOrder },
          }),
        )
      : [
          prisma.link.update({
            where: { id: current.id },
            data: { sortOrder: neighbor.sortOrder },
          }),
          prisma.link.update({
            where: { id: neighbor.id },
            data: { sortOrder: current.sortOrder },
          }),
        ],
  );

  return Response.json({ ok: true, moved: true });
}

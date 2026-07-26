import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";
import { isSafeExternalLink } from "@/lib/safe-url";
import { isNonEmptyString, isOptionalString } from "@/lib/validators";

export async function GET() {
  const links = await prisma.link.findMany({
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { title: "asc" }],
  });
  return Response.json(links);
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "content.links" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (
    !isNonEmptyString(body?.title, 200) ||
    !isNonEmptyString(body?.url, 2000) ||
    !isNonEmptyString(body?.category, 100) ||
    !isOptionalString(body?.description, 1000)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }
  if (!isSafeExternalLink(body.url.trim())) {
    return Response.json(
      { error: "URL must start with http:// or https://" },
      { status: 400 },
    );
  }

  const sortOrder = Number.isFinite(Number(body?.sortOrder))
    ? Number(body.sortOrder)
    : 0;

  const link = await prisma.link.create({
    data: {
      title: body.title.trim(),
      url: body.url.trim(),
      category: body.category.trim(),
      description: body.description?.trim() || null,
      sortOrder,
    },
  });

  void writeAuditLog({
    actor: auth.session,
    action: "link.create",
    entity: "Link",
    entityId: link.id,
    summary: `Created link ${link.title}`,
    ip: getClientIp(request),
  });

  return Response.json(link, { status: 201 });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "content.links" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (
    !isNonEmptyString(body?.id, 100) ||
    !isNonEmptyString(body?.title, 200) ||
    !isNonEmptyString(body?.url, 2000) ||
    !isNonEmptyString(body?.category, 100) ||
    !isOptionalString(body?.description, 1000)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }
  if (!isSafeExternalLink(body.url.trim())) {
    return Response.json(
      { error: "URL must start with http:// or https://" },
      { status: 400 },
    );
  }

  const sortOrder = Number.isFinite(Number(body?.sortOrder))
    ? Number(body.sortOrder)
    : 0;

  try {
    const link = await prisma.link.update({
      where: { id: body.id },
      data: {
        title: body.title.trim(),
        url: body.url.trim(),
        category: body.category.trim(),
        description: body.description?.trim() || null,
        sortOrder,
      },
    });
    return Response.json(link);
  } catch {
    return Response.json({ error: "Link not found" }, { status: 404 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "content.links" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    await prisma.link.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Link not found" }, { status: 404 });
  }
}

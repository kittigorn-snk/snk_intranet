import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isNonEmptyString, parseBoolean } from "@/lib/validators";

export async function GET() {
  const items = await prisma.announcement.findMany({
    orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
  });
  return Response.json(items);
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "content.announcements" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!isNonEmptyString(body?.title, 200) || !isNonEmptyString(body?.body, 10000)) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const item = await prisma.announcement.create({
    data: {
      title: body.title.trim(),
      body: body.body.trim(),
      isPinned: parseBoolean(body?.isPinned),
      publishedAt: body?.publishedAt ? new Date(body.publishedAt) : new Date(),
    },
  });

  return Response.json(item, { status: 201 });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "content.announcements" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (
    !isNonEmptyString(body?.id, 100) ||
    !isNonEmptyString(body?.title, 200) ||
    !isNonEmptyString(body?.body, 10000)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  try {
    const item = await prisma.announcement.update({
      where: { id: body.id },
      data: {
        title: body.title.trim(),
        body: body.body.trim(),
        isPinned: parseBoolean(body?.isPinned),
        publishedAt: body?.publishedAt
          ? new Date(body.publishedAt)
          : undefined,
      },
    });
    return Response.json(item);
  } catch {
    return Response.json({ error: "Announcement not found" }, { status: 404 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "content.announcements" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    await prisma.announcement.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Announcement not found" }, { status: 404 });
  }
}

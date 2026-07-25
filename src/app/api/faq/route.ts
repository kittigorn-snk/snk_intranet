import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isNonEmptyString, isOptionalString, parseBoolean } from "@/lib/validators";

export async function GET() {
  const auth = await requireAdmin({ permission: "content.faq" });
  const items = await prisma.faqItem.findMany({
    where: auth.ok ? undefined : { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return Response.json(items);
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "content.faq" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (
    !isNonEmptyString(body?.question, 300) ||
    !isNonEmptyString(body?.answer, 10000) ||
    !isNonEmptyString(body?.category, 50) ||
    !isOptionalString(body?.keywords, 500)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isFinite(body.sortOrder)
      ? Math.max(0, Math.floor(body.sortOrder))
      : 0;

  const item = await prisma.faqItem.create({
    data: {
      question: body.question.trim(),
      answer: body.answer.trim(),
      category: body.category.trim(),
      keywords:
        typeof body.keywords === "string" && body.keywords.trim()
          ? body.keywords.trim()
          : null,
      sortOrder,
      isPublished: body?.isPublished === undefined ? true : parseBoolean(body.isPublished),
    },
  });

  return Response.json(item, { status: 201 });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "content.faq" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (
    !isNonEmptyString(body?.id, 100) ||
    !isNonEmptyString(body?.question, 300) ||
    !isNonEmptyString(body?.answer, 10000) ||
    !isNonEmptyString(body?.category, 50) ||
    !isOptionalString(body?.keywords, 500)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isFinite(body.sortOrder)
      ? Math.max(0, Math.floor(body.sortOrder))
      : 0;

  try {
    const item = await prisma.faqItem.update({
      where: { id: body.id },
      data: {
        question: body.question.trim(),
        answer: body.answer.trim(),
        category: body.category.trim(),
        keywords:
          typeof body.keywords === "string" && body.keywords.trim()
            ? body.keywords.trim()
            : null,
        sortOrder,
        isPublished: parseBoolean(body?.isPublished),
      },
    });
    return Response.json(item);
  } catch {
    return Response.json({ error: "FAQ not found" }, { status: 404 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "content.faq" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    await prisma.faqItem.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "FAQ not found" }, { status: 404 });
  }
}

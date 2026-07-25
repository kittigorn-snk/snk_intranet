import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notifyAdmins } from "@/lib/notify";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString, isOptionalString } from "@/lib/validators";

const CATEGORIES = new Set(["improvement", "request", "bug", "other"]);
const STATUSES = new Set(["new", "reviewed", "planned", "done"]);

export async function GET() {
  const auth = await requireAdmin({ permission: "requests.feedback" });
  if (!auth.ok) return auth.response;

  const items = await prisma.feedback.findMany({
    orderBy: [{ createdAt: "desc" }],
  });
  return Response.json(items);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`feedback:${ip}`, { limit: 10, windowMs: 60 * 60 * 1000 });
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many submissions. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      },
    );
  }

  const body = await request.json().catch(() => null);
  const name = body?.name;
  const message = body?.message;
  const category = typeof body?.category === "string" ? body.category.trim() : "";
  const department = body?.department;
  const contact = body?.contact;

  if (
    !isNonEmptyString(name, 100) ||
    !isNonEmptyString(message, 5000) ||
    !CATEGORIES.has(category) ||
    !isOptionalString(department, 100) ||
    !isOptionalString(contact, 150)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const item = await prisma.feedback.create({
    data: {
      name: name.trim(),
      message: message.trim(),
      category,
      department:
        typeof department === "string" && department.trim()
          ? department.trim()
          : null,
      contact:
        typeof contact === "string" && contact.trim() ? contact.trim() : null,
      status: "new",
    },
  });

  void notifyAdmins({
    title: "ความคิดเห็นใหม่",
    summary: `จาก: ${item.name}\nประเภท: ${item.category}\n${item.message.slice(0, 300)}`,
    path: "/feedback",
  });

  return Response.json(
    { ok: true, id: item.id, createdAt: item.createdAt },
    { status: 201 },
  );
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "requests.feedback" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!isNonEmptyString(body?.id, 100)) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  const data: { status?: string; adminNote?: string | null } = {};

  if (body.status !== undefined) {
    if (typeof body.status !== "string" || !STATUSES.has(body.status)) {
      return Response.json({ error: "Invalid status" }, { status: 400 });
    }
    data.status = body.status;
  }

  if (body.adminNote !== undefined) {
    if (!isOptionalString(body.adminNote, 5000)) {
      return Response.json({ error: "Invalid admin note" }, { status: 400 });
    }
    data.adminNote =
      typeof body.adminNote === "string" && body.adminNote.trim()
        ? body.adminNote.trim()
        : null;
  }

  try {
    const item = await prisma.feedback.update({
      where: { id: body.id },
      data,
    });
    return Response.json(item);
  } catch {
    return Response.json({ error: "Feedback not found" }, { status: 404 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "requests.feedback" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    await prisma.feedback.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Feedback not found" }, { status: 404 });
  }
}

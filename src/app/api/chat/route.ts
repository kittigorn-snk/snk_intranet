import { requireAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  clearChatTokenCookie,
  getChatTokenFromCookies,
  setChatTokenCookie,
} from "@/lib/chat-cookie";
import { createChatThread, serializeThread } from "@/lib/chat";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString, isOptionalString } from "@/lib/validators";

const STATUSES = new Set(["open", "waiting_admin", "answered", "closed"]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const wantInbox = searchParams.get("inbox") === "1";
  const tokenParam = searchParams.get("token");
  const cookieToken = await getChatTokenFromCookies();
  const token = cookieToken || tokenParam;

  if (!wantInbox && token) {
    const thread = await prisma.chatThread.findUnique({
      where: { accessToken: token },
    });
    if (!thread) {
      if (cookieToken) await clearChatTokenCookie();
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }
    // Prefer cookie; do not echo token in JSON when served from cookie.
    const data = await serializeThread(thread.id, !cookieToken);
    return Response.json(data);
  }

  const auth = await requireAdmin({ permission: "chat.manage" });
  if (!auth.ok) return auth.response;

  const threads = await prisma.chatThread.findMany({
    orderBy: [{ lastMessageAt: "desc" }],
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      _count: { select: { messages: true } },
    },
  });

  return Response.json(
    threads.map((t) => ({
      id: t.id,
      guestName: t.guestName,
      department: t.department,
      contact: t.contact,
      status: t.status,
      lastMessageAt: t.lastMessageAt.toISOString(),
      createdAt: t.createdAt.toISOString(),
      messageCount: t._count.messages,
      lastMessage: t.messages[0]
        ? {
            sender: t.messages[0].sender,
            body: t.messages[0].body,
            createdAt: t.messages[0].createdAt.toISOString(),
          }
        : null,
    })),
  );
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`chat:${ip}`, { limit: 40, windowMs: 60 * 60 * 1000 });
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many messages. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      },
    );
  }

  const body = await request.json().catch(() => null);
  const guestName = body?.guestName;
  const message = body?.message;
  const department = body?.department;
  const contact = body?.contact;

  if (
    !isNonEmptyString(guestName, 100) ||
    !isNonEmptyString(message, 4000) ||
    !isOptionalString(department, 100) ||
    !isOptionalString(contact, 150)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const thread = await createChatThread({
    guestName: guestName.trim(),
    message: message.trim(),
    department:
      typeof department === "string" && department.trim()
        ? department.trim()
        : null,
    contact:
      typeof contact === "string" && contact.trim() ? contact.trim() : null,
  });

  if (thread?.accessToken) {
    await setChatTokenCookie(thread.accessToken);
  }

  // Avoid returning long-lived token to JS when cookie is set.
  if (thread) {
    const { accessToken: _token, ...safe } = thread;
    return Response.json(safe, { status: 201 });
  }

  return Response.json(thread, { status: 201 });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "chat.manage" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!isNonEmptyString(body?.id, 100)) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }
  if (typeof body?.status !== "string" || !STATUSES.has(body.status)) {
    return Response.json({ error: "Invalid status" }, { status: 400 });
  }

  try {
    const item = await prisma.chatThread.update({
      where: { id: body.id },
      data: { status: body.status },
    });
    void writeAuditLog({
      actor: auth.session,
      action: "chat.status",
      entity: "ChatThread",
      entityId: item.id,
      summary: `Chat status → ${item.status}`,
      ip: getClientIp(request),
    });
    return Response.json({
      id: item.id,
      status: item.status,
      updatedAt: item.updatedAt.toISOString(),
    });
  } catch {
    return Response.json({ error: "Thread not found" }, { status: 404 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "chat.manage" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const resetGuest = searchParams.get("resetGuest");

  if (resetGuest === "1") {
    await clearChatTokenCookie();
    return Response.json({ ok: true });
  }

  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    await prisma.chatThread.delete({ where: { id } });
    void writeAuditLog({
      actor: auth.session,
      action: "chat.delete",
      entity: "ChatThread",
      entityId: id,
      summary: `Deleted chat thread ${id}`,
      ip: getClientIp(request),
    });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Thread not found" }, { status: 404 });
  }
}

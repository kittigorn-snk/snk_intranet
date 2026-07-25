import { randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import {
  botEscalateReply,
  botNoMatchReply,
  botReplyFromFaq,
  matchFaq,
  wantsAdmin,
} from "@/lib/faq-match";
import { notifyAdmins } from "@/lib/notify";

export function createAccessToken() {
  return randomBytes(24).toString("hex");
}

export async function serializeThread(threadId: string, includeToken = false) {
  const thread = await prisma.chatThread.findUnique({
    where: { id: threadId },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!thread) return null;

  return {
    id: thread.id,
    accessToken: includeToken ? thread.accessToken : undefined,
    guestName: thread.guestName,
    department: thread.department,
    contact: thread.contact,
    status: thread.status,
    lastMessageAt: thread.lastMessageAt.toISOString(),
    createdAt: thread.createdAt.toISOString(),
    messages: thread.messages.map((m) => ({
      id: m.id,
      sender: m.sender,
      body: m.body,
      faqItemId: m.faqItemId,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

async function appendBotAndMaybeNotify(params: {
  threadId: string;
  userText: string;
  guestName: string;
  notify: boolean;
}) {
  const faqs = await prisma.faqItem.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  const escalate = wantsAdmin(params.userText);
  const match = escalate ? null : matchFaq(params.userText, faqs);

  let botBody: string;
  let faqItemId: string | null = null;
  let status: string;
  let shouldNotify = params.notify;

  if (match) {
    botBody = botReplyFromFaq(match);
    faqItemId = match.item.id;
    status = "answered";
    shouldNotify = false;
  } else if (escalate) {
    botBody = botEscalateReply();
    status = "waiting_admin";
    shouldNotify = true;
  } else {
    botBody = botNoMatchReply();
    status = "waiting_admin";
    shouldNotify = true;
  }

  const botMessage = await prisma.chatMessage.create({
    data: {
      threadId: params.threadId,
      sender: "bot",
      body: botBody,
      faqItemId,
    },
  });

  await prisma.chatThread.update({
    where: { id: params.threadId },
    data: {
      status,
      lastMessageAt: botMessage.createdAt,
    },
  });

  if (shouldNotify) {
    void notifyAdmins({
      title: "ข้อความแชทใหม่จากผู้ใช้",
      summary: `จาก: ${params.guestName}\n${params.userText.slice(0, 300)}`,
      path: "/chat",
    });
  }

  return { botMessage, status, matchedFaq: match?.item.id ?? null };
}

export async function createChatThread(params: {
  guestName: string;
  department?: string | null;
  contact?: string | null;
  message: string;
}) {
  const accessToken = createAccessToken();
  const now = new Date();

  const thread = await prisma.chatThread.create({
    data: {
      accessToken,
      guestName: params.guestName,
      department: params.department || null,
      contact: params.contact || null,
      status: "open",
      lastMessageAt: now,
      messages: {
        create: {
          sender: "user",
          body: params.message,
          createdAt: now,
        },
      },
    },
  });

  await appendBotAndMaybeNotify({
    threadId: thread.id,
    userText: params.message,
    guestName: params.guestName,
    notify: true,
  });

  return serializeThread(thread.id, true);
}

export async function postUserMessage(params: {
  accessToken: string;
  message: string;
}) {
  const thread = await prisma.chatThread.findUnique({
    where: { accessToken: params.accessToken },
  });
  if (!thread) return { error: "Thread not found", status: 404 as const };
  if (thread.status === "closed") {
    return { error: "Thread is closed", status: 400 as const };
  }

  const userMessage = await prisma.chatMessage.create({
    data: {
      threadId: thread.id,
      sender: "user",
      body: params.message,
    },
  });

  await prisma.chatThread.update({
    where: { id: thread.id },
    data: { lastMessageAt: userMessage.createdAt, status: "open" },
  });

  await appendBotAndMaybeNotify({
    threadId: thread.id,
    userText: params.message,
    guestName: thread.guestName,
    notify: true,
  });

  return { data: await serializeThread(thread.id, true) };
}

export async function postAdminMessage(params: {
  threadId: string;
  message: string;
}) {
  const thread = await prisma.chatThread.findUnique({
    where: { id: params.threadId },
  });
  if (!thread) return { error: "Thread not found", status: 404 as const };

  const adminMessage = await prisma.chatMessage.create({
    data: {
      threadId: thread.id,
      sender: "admin",
      body: params.message,
    },
  });

  await prisma.chatThread.update({
    where: { id: thread.id },
    data: {
      lastMessageAt: adminMessage.createdAt,
      status: "answered",
    },
  });

  return { data: await serializeThread(thread.id, false) };
}

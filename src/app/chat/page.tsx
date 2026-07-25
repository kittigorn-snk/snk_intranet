import { ChatBoard } from "@/components/chat/ChatBoard";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const admin = await isAdmin();

  const [threads, faqs] = await Promise.all([
    admin
      ? prisma.chatThread.findMany({
          orderBy: [{ lastMessageAt: "desc" }],
          include: {
            messages: { orderBy: { createdAt: "desc" }, take: 1 },
            _count: { select: { messages: true } },
          },
        })
      : Promise.resolve([]),
    prisma.faqItem.findMany({
      where: { isPublished: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, question: true },
      take: 8,
    }),
  ]);

  return (
    <ChatBoard
      isAdmin={admin}
      faqSuggestions={faqs}
      initialThreads={threads.map((t) => ({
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
      }))}
    />
  );
}

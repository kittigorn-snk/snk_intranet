import { requireAdmin } from "@/lib/auth";
import { serializeThread } from "@/lib/chat";
import { prisma } from "@/lib/db";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  const thread = await prisma.chatThread.findUnique({ where: { id } });
  if (!thread) {
    return Response.json({ error: "Thread not found" }, { status: 404 });
  }

  if (token) {
    if (thread.accessToken !== token) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    return Response.json(await serializeThread(thread.id, true));
  }

  const auth = await requireAdmin({ permission: "chat.manage" });
  if (!auth.ok) return auth.response;

  return Response.json(await serializeThread(thread.id, false));
}

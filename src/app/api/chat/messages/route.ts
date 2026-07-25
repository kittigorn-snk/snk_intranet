import { requireAdmin } from "@/lib/auth";
import { getChatTokenFromCookies } from "@/lib/chat-cookie";
import { postAdminMessage, postUserMessage } from "@/lib/chat";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString } from "@/lib/validators";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const message = body?.message;

  if (!isNonEmptyString(message, 4000)) {
    return Response.json({ error: "Invalid message" }, { status: 400 });
  }

  const auth = await requireAdmin({ permission: "chat.manage" });
  if (auth.ok && isNonEmptyString(body?.threadId, 100)) {
    const result = await postAdminMessage({
      threadId: body.threadId,
      message: message.trim(),
    });
    if ("error" in result) {
      return Response.json({ error: result.error }, { status: result.status });
    }
    return Response.json(result.data);
  }

  const cookieToken = await getChatTokenFromCookies();
  const token =
    cookieToken ||
    (isNonEmptyString(body?.token, 64) ? body.token : null);

  if (!token) {
    return Response.json({ error: "Missing token" }, { status: 400 });
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`chat-msg:${ip}`, {
    limit: 60,
    windowMs: 60 * 60 * 1000,
  });
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many messages. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      },
    );
  }

  const result = await postUserMessage({
    accessToken: token,
    message: message.trim(),
  });
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: result.status });
  }
  // Strip token from response when using cookie auth.
  if (cookieToken && result.data) {
    const { accessToken: _t, ...safe } = result.data;
    return Response.json(safe);
  }
  return Response.json(result.data);
}

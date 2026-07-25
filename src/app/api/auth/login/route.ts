import { authenticateUser, createSession } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isValidUsername } from "@/lib/password-policy";
import { isNonEmptyString } from "@/lib/validators";
import { prisma } from "@/lib/db";
import { notifyAdminLogin } from "@/lib/notify";
import { getPendingRequestCounts } from "@/lib/pending";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`login:${ip}`, { limit: 20, windowMs: 15 * 60 * 1000 });

  if (!rate.allowed) {
    return Response.json(
      { error: "Too many login attempts from this IP. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      },
    );
  }

  const body = await request.json().catch(() => null);
  const username = body?.username;
  const password = body?.password;

  if (!isNonEmptyString(username, 50) || !isNonEmptyString(password, 200)) {
    return Response.json(
      { error: "Username and password are required" },
      { status: 400 },
    );
  }

  if (!isValidUsername(username.trim())) {
    return Response.json(
      { error: "Invalid username or password" },
      { status: 401 },
    );
  }

  const result = await authenticateUser(username, password);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  await createSession(result.user);

  const dbUser = await prisma.user.findUnique({
    where: { id: result.user.userId },
    select: { mustChangePassword: true },
  });

  const pending = await getPendingRequestCounts();

  void writeAuditLog({
    actor: result.user,
    action: "auth.login",
    entity: "User",
    entityId: result.user.userId,
    summary: `Login success: ${result.user.username}`,
    ip,
  });

  void notifyAdminLogin({
    userId: result.user.userId,
    username: result.user.username,
    ip,
  });

  return Response.json({
    ok: true,
    user: {
      username: result.user.username,
      role: result.user.role,
      mustChangePassword: !!dbUser?.mustChangePassword,
    },
    pending,
  });
}

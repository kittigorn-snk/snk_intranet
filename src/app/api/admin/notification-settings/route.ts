import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sendTestNotification } from "@/lib/notify";
import { isOptionalString, parseBoolean } from "@/lib/validators";

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function GET() {
  const auth = await requireAdmin({ permission: "notify.settings" });
  if (!auth.ok) return auth.response;

  const user = await prisma.user.findUnique({
    where: { id: auth.session.userId },
    select: {
      email: true,
      telegramChatId: true,
      notifyEmail: true,
      notifyTelegram: true,
      notifyOnLogin: true,
      notifyDigest: true,
    },
  });

  if (!user) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  return Response.json({
    ...user,
    telegramConfigured: !!process.env.TELEGRAM_BOT_TOKEN,
    smtpConfigured: !!(
      process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
    ),
  });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "notify.settings" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const emailRaw = body?.email;
  const telegramChatIdRaw = body?.telegramChatId;
  const notifyEmail = parseBoolean(body?.notifyEmail);
  const notifyTelegram = parseBoolean(body?.notifyTelegram);
  const notifyOnLogin = parseBoolean(body?.notifyOnLogin);
  const notifyDigest = parseBoolean(body?.notifyDigest);

  if (!isOptionalString(emailRaw, 150) || !isOptionalString(telegramChatIdRaw, 50)) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const email =
    typeof emailRaw === "string" && emailRaw.trim() ? emailRaw.trim() : null;
  const telegramChatId =
    typeof telegramChatIdRaw === "string" && telegramChatIdRaw.trim()
      ? telegramChatIdRaw.trim()
      : null;

  if (email && !isValidEmail(email)) {
    return Response.json({ error: "Invalid email address" }, { status: 400 });
  }

  if (telegramChatId && !/^-?\d{5,20}$/.test(telegramChatId)) {
    return Response.json({ error: "Invalid Telegram chat id" }, { status: 400 });
  }

  if (notifyEmail && !email) {
    return Response.json(
      { error: "Email is required when email notifications are enabled" },
      { status: 400 },
    );
  }

  if (notifyTelegram && !telegramChatId) {
    return Response.json(
      { error: "Telegram chat id is required when Telegram notifications are enabled" },
      { status: 400 },
    );
  }

  const updated = await prisma.user.update({
    where: { id: auth.session.userId },
    data: {
      email,
      telegramChatId,
      notifyEmail,
      notifyTelegram,
      notifyOnLogin,
      notifyDigest,
    },
    select: {
      email: true,
      telegramChatId: true,
      notifyEmail: true,
      notifyTelegram: true,
      notifyOnLogin: true,
      notifyDigest: true,
    },
  });

  return Response.json(updated);
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "notify.settings" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  if (body?.action !== "test") {
    return Response.json({ error: "Unsupported action" }, { status: 400 });
  }

  const result = await sendTestNotification(auth.session.userId);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  return Response.json({ ok: true, detail: result.detail });
}

import nodemailer from "nodemailer";
import { prisma } from "@/lib/db";
import { formatPendingSummary, getPendingRequestCounts } from "@/lib/pending";

export type AdminAlert = {
  title: string;
  summary: string;
  path: string;
};

function appBaseUrl() {
  return (process.env.APP_BASE_URL || "http://localhost:3007").replace(/\/$/, "");
}

async function sendTelegram(chatId: string, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.warn("[notify] TELEGRAM_BOT_TOKEN is not configured");
    return { ok: false as const, error: "Telegram bot token missing" };
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[notify] Telegram failed:", res.status, body);
    return { ok: false as const, error: "Telegram send failed" };
  }

  return { ok: true as const };
}

async function sendEmail(to: string, subject: string, text: string) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;

  if (!host || !user || !pass || !from) {
    console.warn("[notify] SMTP is not fully configured");
    return { ok: false as const, error: "SMTP not configured" };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to,
    subject,
    text,
  });

  return { ok: true as const };
}

function buildMessage(alert: AdminAlert) {
  const link = `${appBaseUrl()}${alert.path}`;
  return {
    subject: `[SNK Intranet] ${alert.title}`,
    text: `${alert.title}\n\n${alert.summary}\n\nเปิดดูรายละเอียด: ${link}`,
  };
}

/**
 * Notify active admins according to each user's channel preferences.
 * Failures are logged and do not throw to callers.
 */
export async function notifyAdmins(alert: AdminAlert) {
  const admins = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { in: ["admin", "superadmin", "it", "hr", "security"] },
      OR: [{ notifyEmail: true }, { notifyTelegram: true }],
    },
    select: {
      id: true,
      username: true,
      email: true,
      telegramChatId: true,
      notifyEmail: true,
      notifyTelegram: true,
      notifyDigest: true,
    },
  });

  if (admins.length === 0) {
    return { sent: 0, skipped: 0 };
  }

  const { subject, text } = buildMessage(alert);
  let sent = 0;
  let skipped = 0;

  await Promise.all(
    admins.map(async (admin) => {
      if (admin.notifyDigest) {
        await prisma.notificationDigest.create({
          data: {
            userId: admin.id,
            title: alert.title.slice(0, 200),
            summary: alert.summary.slice(0, 5000),
            path: alert.path.slice(0, 200),
          },
        });
        skipped += 1;
        return;
      }

      const tasks: Promise<unknown>[] = [];

      if (admin.notifyEmail) {
        if (admin.email) {
          tasks.push(
            sendEmail(admin.email, subject, text).then((r) => {
              if (r.ok) sent += 1;
              else skipped += 1;
            }),
          );
        } else {
          skipped += 1;
          console.warn(`[notify] ${admin.username}: email enabled but email empty`);
        }
      }

      if (admin.notifyTelegram) {
        if (admin.telegramChatId) {
          tasks.push(
            sendTelegram(admin.telegramChatId, text).then((r) => {
              if (r.ok) sent += 1;
              else skipped += 1;
            }),
          );
        } else {
          skipped += 1;
          console.warn(
            `[notify] ${admin.username}: telegram enabled but chat id empty`,
          );
        }
      }

      await Promise.allSettled(tasks);
    }),
  );

  return { sent, skipped };
}

/** Flush queued digest notifications (call hourly via cron). */
export async function flushNotificationDigests() {
  const pending = await prisma.notificationDigest.findMany({
    orderBy: { createdAt: "asc" },
    take: 500,
  });
  if (pending.length === 0) return { users: 0, messages: 0 };

  const byUser = new Map<string, typeof pending>();
  for (const row of pending) {
    const list = byUser.get(row.userId) || [];
    list.push(row);
    byUser.set(row.userId, list);
  }

  let users = 0;
  for (const [userId, items] of byUser) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        username: true,
        email: true,
        telegramChatId: true,
        notifyEmail: true,
        notifyTelegram: true,
        isActive: true,
      },
    });
    if (!user || !user.isActive) continue;

    const summary = items
      .map((i) => `• ${i.title}\n  ${i.summary.slice(0, 180)}`)
      .join("\n\n");

    await notifyUserChannels(user, {
      title: `สรุปการแจ้งเตือน (${items.length} รายการ)`,
      summary,
      path: items[0]?.path || "/",
    });
    users += 1;
  }

  await prisma.notificationDigest.deleteMany({
    where: { id: { in: pending.map((p) => p.id) } },
  });

  return { users, messages: pending.length };
}

async function notifyUserChannels(
  user: {
    username: string;
    email: string | null;
    telegramChatId: string | null;
    notifyEmail: boolean;
    notifyTelegram: boolean;
  },
  alert: AdminAlert,
) {
  const { subject, text } = buildMessage(alert);
  const tasks: Promise<unknown>[] = [];

  if (user.notifyEmail && user.email) {
    tasks.push(sendEmail(user.email, subject, text));
  }
  if (user.notifyTelegram && user.telegramChatId) {
    tasks.push(sendTelegram(user.telegramChatId, text));
  }

  await Promise.allSettled(tasks);
}

/** Notify the logging-in admin about login + pending requests. */
export async function notifyAdminLogin(params: {
  userId: string;
  username: string;
  ip: string;
}) {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: {
      username: true,
      email: true,
      telegramChatId: true,
      notifyEmail: true,
      notifyTelegram: true,
      notifyOnLogin: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive || !user.notifyOnLogin) {
    return;
  }

  if (!user.notifyEmail && !user.notifyTelegram) {
    return;
  }

  const pending = await getPendingRequestCounts();
  const now = new Date().toLocaleString("th-TH", { hour12: false });

  await notifyUserChannels(user, {
    title: "Admin เข้าสู่ระบบ",
    summary: [
      `ผู้ใช้: ${params.username}`,
      `เวลา: ${now}`,
      `IP: ${params.ip}`,
      "",
      "รายการรอดำเนินการ:",
      formatPendingSummary(pending),
    ].join("\n"),
    path: pending.total > 0 ? "/wifi" : "/",
  });
}

/** Notify superadmins about user administration events. */
export async function notifySuperadminsUserEvent(alert: AdminAlert) {
  const admins = await prisma.user.findMany({
    where: {
      isActive: true,
      role: "superadmin",
      OR: [{ notifyEmail: true }, { notifyTelegram: true }],
    },
    select: {
      username: true,
      email: true,
      telegramChatId: true,
      notifyEmail: true,
      notifyTelegram: true,
    },
  });

  await Promise.allSettled(
    admins.map((admin) => notifyUserChannels(admin, alert)),
  );
}

export async function sendInviteEmail(params: {
  to: string;
  username: string;
  inviteUrl: string;
  invitedBy: string;
}) {
  const subject = "[SNK Intranet] คำเชิญเป็นผู้ดูแลระบบ";
  const text = [
    "คุณได้รับคำเชิญให้เป็นผู้ดูแลระบบ SNK Intranet",
    "",
    `ชื่อผู้ใช้: ${params.username}`,
    `เชิญโดย: ${params.invitedBy}`,
    "",
    "เปิดลิงก์นี้เพื่อตั้งรหัสผ่าน (หมดอายุตามที่กำหนด):",
    params.inviteUrl,
  ].join("\n");

  return sendEmail(params.to, subject, text);
}

export async function sendTestNotification(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) {
    return { ok: false as const, error: "User not found" };
  }

  const alert: AdminAlert = {
    title: "ทดสอบการแจ้งเตือน",
    summary: `นี่คือข้อความทดสอบสำหรับผู้ดูแล ${user.username}`,
    path: "/admin/notifications",
  };
  const { subject, text } = buildMessage(alert);
  const results: string[] = [];

  if (user.notifyEmail) {
    if (!user.email) {
      results.push("email: missing address");
    } else {
      const r = await sendEmail(user.email, subject, text);
      results.push(r.ok ? "email: ok" : `email: ${r.error}`);
    }
  }

  if (user.notifyTelegram) {
    if (!user.telegramChatId) {
      results.push("telegram: missing chat id");
    } else {
      const r = await sendTelegram(user.telegramChatId, text);
      results.push(r.ok ? "telegram: ok" : `telegram: ${r.error}`);
    }
  }

  if (!user.notifyEmail && !user.notifyTelegram) {
    return { ok: false as const, error: "No notification channel enabled" };
  }

  const failed = results.some((line) => !line.endsWith(": ok"));
  return failed
    ? { ok: false as const, error: results.join("; ") }
    : { ok: true as const, detail: results.join("; ") };
}

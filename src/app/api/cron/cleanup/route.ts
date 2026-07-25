import { prisma } from "@/lib/db";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") || "";
  return header === `Bearer ${secret}`;
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const days = Math.max(1, Number(process.env.DATA_RETENTION_DAYS || 180));
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [feedback, wifi, cctv, chats, digests, audits] = await Promise.all([
    prisma.feedback.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.wifiRequest.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.cctvRequest.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.chatThread.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.notificationDigest.deleteMany({
      where: { createdAt: { lt: cutoff } },
    }),
    prisma.auditLog.deleteMany({
      where: {
        createdAt: {
          lt: new Date(Date.now() - Math.max(days, 365) * 24 * 60 * 60 * 1000),
        },
      },
    }),
  ]);

  return Response.json({
    ok: true,
    days,
    deleted: {
      feedback: feedback.count,
      wifi: wifi.count,
      cctv: cctv.count,
      chats: chats.count,
      digests: digests.count,
      audits: audits.count,
    },
  });
}

import { prisma } from "@/lib/db";

export type PendingCounts = {
  wifi: number;
  cctv: number;
  feedback: number;
  chat: number;
  total: number;
};

export async function getPendingRequestCounts(): Promise<PendingCounts> {
  const [wifi, cctv, feedback, chat] = await Promise.all([
    prisma.wifiRequest.count({ where: { status: "new" } }),
    prisma.cctvRequest.count({
      where: { status: { in: ["new", "reviewing"] } },
    }),
    prisma.feedback.count({ where: { status: "new" } }),
    prisma.chatThread.count({
      where: { status: { in: ["open", "waiting_admin"] } },
    }),
  ]);

  return {
    wifi,
    cctv,
    feedback,
    chat,
    total: wifi + cctv + feedback + chat,
  };
}

export function formatPendingSummary(counts: PendingCounts) {
  return [
    `WiFi Hotspot รออนุมัติ: ${counts.wifi}`,
    `CCTV รอตรวจสอบ: ${counts.cctv}`,
    `ความคิดเห็นใหม่: ${counts.feedback}`,
    `แชทรอตอบ: ${counts.chat}`,
    `รวมรายการค้าง: ${counts.total}`,
  ].join("\n");
}

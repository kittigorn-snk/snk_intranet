import { prisma } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";

export async function writeAuditLog(params: {
  actor?: SessionUser | null;
  action: string;
  entity: string;
  entityId?: string | null;
  summary: string;
  ip?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actor?.userId || null,
        actorName: params.actor?.username || null,
        action: params.action.slice(0, 80),
        entity: params.entity.slice(0, 80),
        entityId: params.entityId || null,
        summary: params.summary.slice(0, 5000),
        ip: params.ip || null,
      },
    });
  } catch (err) {
    console.error("[audit] failed to write log", err);
  }
}

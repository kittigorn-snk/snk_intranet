import { writeAuditLog } from "@/lib/audit";
import { createBackup } from "@/lib/backup";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") || "";
  return header === `Bearer ${secret}`;
}

/** Scheduled DB + uploads backup (also prunes backups older than BACKUP_KEEP_DAYS). */
export async function POST(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const backup = await createBackup("cron");
    void writeAuditLog({
      action: "backup.create",
      entity: "Backup",
      entityId: backup.id,
      summary: `Cron backup ${backup.id}`,
    });
    return Response.json({ ok: true, backup });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Backup failed";
    return Response.json({ error: message }, { status: 500 });
  }
}

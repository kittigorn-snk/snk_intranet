import { writeAuditLog } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { isPrivilegedAdminRole } from "@/lib/auth-settings";
import { createBackup, listBackups } from "@/lib/backup";
import { getClientIp } from "@/lib/rate-limit";

async function requireBackupAdmin() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  if (!isPrivilegedAdminRole(auth.session.role)) {
    return {
      ok: false as const,
      response: Response.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return auth;
}

export async function GET() {
  const auth = await requireBackupAdmin();
  if (!auth.ok) return auth.response;

  const items = await listBackups();
  const keepDays = Math.max(1, Number(process.env.BACKUP_KEEP_DAYS || 14));
  return Response.json({ items, keepDays });
}

export async function POST(request: Request) {
  const auth = await requireBackupAdmin();
  if (!auth.ok) return auth.response;

  try {
    const backup = await createBackup("admin");
    void writeAuditLog({
      actor: auth.session,
      action: "backup.create",
      entity: "Backup",
      entityId: backup.id,
      summary: `Created backup ${backup.id}`,
      ip: getClientIp(request),
    });
    return Response.json(backup, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Backup failed";
    return Response.json({ error: message }, { status: 500 });
  }
}

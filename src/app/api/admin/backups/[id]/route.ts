import { writeAuditLog } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { isPrivilegedAdminRole } from "@/lib/auth-settings";
import { deleteBackup, isBackupId } from "@/lib/backup";
import { getClientIp } from "@/lib/rate-limit";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  if (!isPrivilegedAdminRole(auth.session.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  if (!isBackupId(id)) {
    return Response.json({ error: "Invalid backup id" }, { status: 400 });
  }

  try {
    await deleteBackup(id);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Delete failed";
    const status = message === "Backup not found" ? 404 : 400;
    return Response.json({ error: message }, { status });
  }

  void writeAuditLog({
    actor: auth.session,
    action: "backup.delete",
    entity: "Backup",
    entityId: id,
    summary: `Deleted backup ${id}`,
    ip: getClientIp(request),
  });

  return Response.json({ ok: true });
}

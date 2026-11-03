import { writeAuditLog } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { isPrivilegedAdminRole } from "@/lib/auth-settings";
import { isBackupId, openBackupSqlStream } from "@/lib/backup";
import { getClientIp } from "@/lib/rate-limit";

export async function GET(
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
    const file = await openBackupSqlStream(id);
    void writeAuditLog({
      actor: auth.session,
      action: "backup.download",
      entity: "Backup",
      entityId: id,
      summary: `Downloaded SQL dump ${id}`,
      ip: getClientIp(request),
    });

    return new Response(file.stream, {
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Content-Length": String(file.size),
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json({ error: "SQL dump not found" }, { status: 404 });
  }
}

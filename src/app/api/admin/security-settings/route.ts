import { requireAdmin } from "@/lib/auth";
import {
  getAdminLoginMode,
  isAdminLoginMode,
  isPrivilegedAdminRole,
  setAdminLoginMode,
} from "@/lib/auth-settings";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  if (!isPrivilegedAdminRole(auth.session.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const adminLoginMode = await getAdminLoginMode();
  return Response.json({ adminLoginMode });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  if (!isPrivilegedAdminRole(auth.session.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  if (!isAdminLoginMode(body?.adminLoginMode)) {
    return Response.json({ error: "Invalid login mode" }, { status: 400 });
  }

  const adminLoginMode = await setAdminLoginMode(body.adminLoginMode);

  void writeAuditLog({
    actor: auth.session,
    action: "security.login_mode.update",
    entity: "AppSetting",
    entityId: "admin_login_mode",
    summary: `Admin login mode set to ${adminLoginMode}`,
    ip: getClientIp(request),
  });

  return Response.json({ adminLoginMode });
}

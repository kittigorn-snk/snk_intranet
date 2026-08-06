import { redirect } from "next/navigation";
import { SystemHealthPanel } from "@/components/admin/SystemHealthPanel";
import { getSession } from "@/lib/auth";
import { isPrivilegedAdminRole } from "@/lib/auth-settings";
import { collectSystemHealth } from "@/lib/system-health";

export const dynamic = "force-dynamic";

export default async function AdminHealthPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (!isPrivilegedAdminRole(session.role)) redirect("/");

  const report = await collectSystemHealth();
  return <SystemHealthPanel report={report} />;
}

import { redirect } from "next/navigation";
import { SecuritySettingsForm } from "@/components/admin/SecuritySettingsForm";
import { getSession } from "@/lib/auth";
import { isPrivilegedAdminRole } from "@/lib/auth-settings";

export const dynamic = "force-dynamic";

export default async function AdminSecurityPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (!isPrivilegedAdminRole(session.role)) redirect("/");

  return <SecuritySettingsForm />;
}

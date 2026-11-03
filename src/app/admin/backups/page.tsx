import { redirect } from "next/navigation";
import { BackupsManager } from "@/components/admin/BackupsManager";
import { getSession } from "@/lib/auth";
import { isPrivilegedAdminRole } from "@/lib/auth-settings";

export const dynamic = "force-dynamic";

export default async function AdminBackupsPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (!isPrivilegedAdminRole(session.role)) redirect("/");

  return <BackupsManager />;
}

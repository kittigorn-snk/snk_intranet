import { redirect } from "next/navigation";
import { CreateAdminUserForm } from "@/components/admin/CreateAdminUserForm";
import { getSession, requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function CreateAdminUserPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) redirect("/");

  return <CreateAdminUserForm actorRole={auth.session.role} />;
}

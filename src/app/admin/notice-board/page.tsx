import { redirect } from "next/navigation";
import { NoticeBoardForm } from "@/components/admin/NoticeBoardForm";
import { getSession, requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminNoticeBoardPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const auth = await requireAdmin({ permission: "content.announcements" });
  if (!auth.ok) redirect("/");

  return <NoticeBoardForm />;
}

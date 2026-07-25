import { redirect } from "next/navigation";
import { NotificationSettingsForm } from "@/components/admin/NotificationSettingsForm";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return <NotificationSettingsForm />;
}

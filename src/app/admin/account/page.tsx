import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/admin/ChangePasswordForm";
import { getSession } from "@/lib/auth";
import {
  getAdminLoginMode,
  isPrivilegedAdminRole,
} from "@/lib/auth-settings";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminAccountPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      mustChangePassword: true,
      role: true,
      totpEnabled: true,
      totpSecret: true,
    },
  });

  let mustSetup2fa = false;
  if (user && isPrivilegedAdminRole(user.role)) {
    const mode = await getAdminLoginMode();
    mustSetup2fa =
      mode === "password_2fa" && !(user.totpEnabled && user.totpSecret);
  }

  return (
    <ChangePasswordForm
      forced={!!user?.mustChangePassword}
      forcedTotp={mustSetup2fa}
    />
  );
}

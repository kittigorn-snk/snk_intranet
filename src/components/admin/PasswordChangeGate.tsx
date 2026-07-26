"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";

const ALLOWED = ["/admin/account", "/admin/login"];

export function PasswordChangeGate({
  mustChangePassword,
  mustSetup2fa = false,
}: {
  mustChangePassword: boolean;
  mustSetup2fa?: boolean;
}) {
  const { t } = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const blocked = mustChangePassword || mustSetup2fa;

  useEffect(() => {
    if (!blocked) return;
    if (ALLOWED.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
      return;
    }
    router.replace("/admin/account");
  }, [blocked, pathname, router]);

  if (!blocked) return null;
  if (pathname === "/admin/account") return null;

  return (
    <div className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
      {mustChangePassword ? t.gate.mustChange : t.gate.mustSetup2fa}
    </div>
  );
}

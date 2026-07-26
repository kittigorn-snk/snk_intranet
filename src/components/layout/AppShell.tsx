"use client";

import { useState } from "react";
import { PasswordChangeGate } from "@/components/admin/PasswordChangeGate";
import type { Permission } from "@/lib/permissions";
import { Sidebar } from "./Sidebar";
import { SitePopup } from "./SitePopup";
import { Topbar } from "./Topbar";

export function AppShell({
  isAdmin,
  adminUsername,
  adminRole,
  permissions = [],
  mustChangePassword = false,
  mustSetup2fa = false,
  children,
}: {
  isAdmin: boolean;
  adminUsername?: string | null;
  adminRole?: string | null;
  permissions?: Permission[];
  mustChangePassword?: boolean;
  mustSetup2fa?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-full bg-[var(--background)]">
      <Sidebar
        isAdmin={isAdmin}
        adminUsername={adminUsername}
        adminRole={adminRole}
        permissions={permissions}
        open={open}
        onClose={() => setOpen(false)}
      />
      <div className="flex min-h-full min-w-0 flex-1 flex-col">
        <Topbar onMenuClick={() => setOpen(true)} />
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          {isAdmin ? (
            <PasswordChangeGate
              mustChangePassword={mustChangePassword}
              mustSetup2fa={mustSetup2fa}
            />
          ) : null}
          {children}
        </main>
      </div>
      <SitePopup />
    </div>
  );
}

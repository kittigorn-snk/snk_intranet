"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import type { Permission } from "@/lib/permissions";
import { BrandLogo } from "./BrandLogo";

function navClass(active: boolean) {
  return `block rounded-md px-3 py-2.5 text-sm font-medium transition ${
    active
      ? "bg-[color:var(--sidebar-active)] font-semibold text-[color:var(--sidebar-active-text)] shadow-[inset_3px_0_0_0_var(--brand-navy)]"
      : "text-[color:var(--sidebar-text)] hover:bg-[color:var(--sidebar-hover)] hover:text-[color:var(--sidebar-text-strong)]"
  }`;
}

function adminNavClass(active: boolean) {
  return `block rounded-md px-3 py-2.5 text-sm font-medium transition ${
    active
      ? "bg-[color:var(--sidebar-admin-active)] font-semibold text-[color:var(--sidebar-admin-active-text)] shadow-[inset_3px_0_0_0_var(--sidebar-admin-accent)]"
      : "text-[color:var(--sidebar-admin-text)] hover:bg-[color:var(--sidebar-admin-hover)] hover:text-[color:var(--sidebar-admin-active-text)]"
  }`;
}

export function Sidebar({
  isAdmin,
  adminUsername,
  adminRole,
  permissions = [],
  open,
  onClose,
}: {
  isAdmin: boolean;
  adminUsername?: string | null;
  adminRole?: string | null;
  permissions?: Permission[];
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const { t } = useLocale();
  const can = (p: Permission) => permissions.includes(p);

  const nav = [
    { href: "/", label: t.nav.home },
    { href: "/links", label: t.nav.links },
    { href: "/documents", label: t.nav.documents },
    { href: "/downloads", label: t.nav.downloads },
    { href: "/announcements", label: t.nav.announcements },
    { href: "/videos", label: t.nav.videos },
    { href: "/wifi", label: t.nav.wifi },
    { href: "/cctv", label: t.nav.cctv },
    { href: "/feedback", label: t.nav.feedback },
    { href: "/faq", label: t.nav.faq },
    { href: "/chat", label: t.nav.chat },
  ];

  const inventoryNav = [
    can("inventory.computers")
      ? { href: "/admin/computers", label: t.nav.computersDb }
      : null,
    can("inventory.software")
      ? { href: "/admin/software", label: t.nav.softwareDb }
      : null,
    can("inventory.cctv")
      ? { href: "/admin/cctv-cameras", label: t.nav.cctvDb }
      : null,
    can("inventory.iot")
      ? { href: "/admin/iot", label: t.nav.iotDb }
      : null,
    isAdmin
      ? {
          href: "https://script.google.com/macros/s/AKfycbwss9esGmmBXW5ZE-UzFYu6cfVnYctQE113GRLJApG2zQ5q5Yqvo-YRlkJ2LCGemom1/exec",
          label: t.nav.serverRoomTemp,
          external: true,
        }
      : null,
  ].filter(Boolean) as { href: string; label: string; external?: boolean }[];

  const adminNav = [
    can("users.manage")
      ? { href: "/admin/users", label: t.nav.adminUsers }
      : null,
    can("users.manage")
      ? { href: "/admin/users/new", label: t.nav.addAdminUser }
      : null,
    can("users.manage")
      ? { href: "/admin/groups", label: t.nav.adminGroups }
      : null,
    can("content.popups")
      ? { href: "/admin/popups", label: t.nav.popups }
      : null,
    can("content.announcements")
      ? { href: "/admin/notice-board", label: t.nav.noticeBoard }
      : null,
    can("audit.read") ? { href: "/admin/audit", label: t.nav.audit } : null,
    can("notify.settings")
      ? { href: "/admin/notifications", label: t.nav.notifications }
      : null,
    adminRole === "admin" || adminRole === "superadmin"
      ? { href: "/admin/security", label: t.nav.security }
      : null,
    adminRole === "admin" || adminRole === "superadmin"
      ? { href: "/admin/health", label: t.nav.systemHealth }
      : null,
    adminRole === "admin" || adminRole === "superadmin"
      ? { href: "/admin/backups", label: t.nav.backups }
      : null,
    { href: "/admin/account", label: t.nav.changePassword },
  ].filter(Boolean) as { href: string; label: string }[];

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-black/40 transition md:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
      />
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] transition-transform md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="border-b border-[var(--sidebar-border)] px-5 py-4">
          <BrandLogo onNavigate={onClose} />
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {nav.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={navClass(active)}
              >
                {item.label}
              </Link>
            );
          })}

          {isAdmin && inventoryNav.length > 0 ? (
            <div className="mt-4 rounded-lg border border-[color:var(--sidebar-admin-border)] bg-[color:var(--sidebar-admin-panel)] px-1 py-2">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[color:var(--sidebar-admin-label)]">
                {t.nav.inventorySection}
              </p>
              {inventoryNav.map((item) => {
                if (item.external) {
                  return (
                    <a
                      key={item.href}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={onClose}
                      className={adminNavClass(false)}
                    >
                      {item.label}
                    </a>
                  );
                }
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={adminNavClass(active)}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ) : null}

          {isAdmin ? (
            <div className="mt-3 rounded-lg border border-[color:var(--sidebar-admin-border)] bg-[color:var(--sidebar-admin-panel)] px-1 py-2">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[color:var(--sidebar-admin-label)]">
                {t.nav.administration}
              </p>
              {adminNav.map((item) => {
                const longerMatch = adminNav.some(
                  (other) =>
                    other.href !== item.href &&
                    other.href.startsWith(`${item.href}/`) &&
                    (pathname === other.href ||
                      pathname.startsWith(`${other.href}/`)),
                );
                const active =
                  !longerMatch &&
                  (pathname === item.href ||
                    pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={adminNavClass(active)}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ) : null}
        </nav>

        <div className="border-t border-[var(--sidebar-border)] px-4 py-4">
          {isAdmin ? (
            <div className="space-y-3">
              <p className="text-xs text-[var(--sidebar-text-muted)]">
                {t.auth.signedInAs}{" "}
                <span className="font-medium text-[var(--sidebar-text-strong)]">
                  {adminUsername || "admin"}
                </span>
                {adminRole ? (
                  <span className="mt-1 block opacity-80">{adminRole}</span>
                ) : null}
              </p>
              <Button variant="secondary" type="button" className="w-full" onClick={logout}>
                {t.auth.logout}
              </Button>
            </div>
          ) : (
            <Link href="/admin/login" onClick={onClose}>
              <Button variant="secondary" type="button" className="w-full">
                {t.auth.adminLogin}
              </Button>
            </Link>
          )}
        </div>
      </aside>
    </>
  );
}

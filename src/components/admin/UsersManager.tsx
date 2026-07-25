"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Label } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { assignableRoles } from "@/lib/role-policy";
import { formatDate } from "@/lib/validators";

export type AdminUser = {
  id: string;
  username: string;
  displayName: string | null;
  role: string;
  department: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  expiresAt: string | null;
  totpEnabled: boolean;
  createdAt: string;
};

export function UsersManager({
  users,
  currentUserId,
  actorRole,
}: {
  users: AdminUser[];
  currentUserId: string;
  actorRole: string;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const roles = useMemo(() => assignableRoles(actorRole), [actorRole]);
  const [resetUser, setResetUser] = useState<AdminUser | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function changeRole(user: AdminUser, role: string) {
    const res = await fetch("/api/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: user.id, role }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "Update failed");
      return;
    }
    router.refresh();
  }

  async function toggleActive(user: AdminUser) {
    const res = await fetch("/api/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: user.id, isActive: !user.isActive }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "Update failed");
      return;
    }
    router.refresh();
  }

  async function unlockUser(user: AdminUser) {
    const res = await fetch("/api/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: user.id, unlock: true }),
    });
    if (res.ok) router.refresh();
  }

  async function revokeSessions(user: AdminUser) {
    if (!confirm(t.users.confirmRevokeAll)) return;
    const res = await fetch("/api/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: user.id, revokeSessions: true }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "Failed");
      return;
    }
    if (user.id === currentUserId) {
      window.location.href = "/admin/login";
      return;
    }
    router.refresh();
  }

  async function resetPassword(e: FormEvent) {
    e.preventDefault();
    if (!resetUser) return;
    setLoading(true);
    setError("");
    const res = await fetch("/api/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: resetUser.id, password: newPassword }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Reset failed");
      return;
    }
    setResetUser(null);
    setNewPassword("");
    router.refresh();
  }

  return (
    <div>
      <PageHeader
        title={t.users.title}
        description={t.users.description}
        actions={
          <Link href="/admin/users/new">
            <Button type="button">{t.users.add}</Button>
          </Link>
        }
      />

      {users.length === 0 ? (
        <EmptyState title={t.users.emptyTitle} description={t.users.emptyDesc} />
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          {users.map((user) => {
            const locked =
              !!user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now();
            const roleOptions =
              roles.includes(user.role as (typeof roles)[number])
                ? roles
                : ([user.role, ...roles] as string[]);
            return (
              <li
                key={user.id}
                className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div>
                  <p className="font-medium text-[var(--text)]">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="hover:underline"
                    >
                      {user.username}
                    </Link>
                    {user.id === currentUserId ? (
                      <span className="ml-2 text-xs text-[var(--text-muted)]">
                        ({t.common.you})
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {user.displayName || t.users.noDisplayName}
                    {user.department ? ` · ${user.department}` : ""} · {user.role}
                    {!user.isActive ? ` · ${t.common.inactive}` : ""}
                    {user.mustChangePassword ? ` · ${t.common.mustChangePassword}` : ""}
                    {locked ? ` · ${t.common.locked}` : ""}
                    {user.totpEnabled ? " · 2FA" : ""}
                    {user.expiresAt
                      ? ` · exp ${formatDate(user.expiresAt)}`
                      : ""}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {t.common.lastLogin}:{" "}
                    {user.lastLoginAt ? formatDate(user.lastLoginAt) : t.common.never} ·{" "}
                    {t.common.created} {formatDate(user.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/admin/users/${user.id}`}>
                    <Button type="button" variant="secondary">
                      {t.users.viewDetail}
                    </Button>
                  </Link>
                  <select
                    className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm"
                    value={user.role}
                    onChange={(e) => changeRole(user, e.target.value)}
                    disabled={
                      user.id === currentUserId ||
                      roles.length === 0 ||
                      ((user.role === "superadmin" || user.role === "admin") &&
                        actorRole !== "superadmin")
                    }
                  >
                    {roleOptions.map((role) => (
                      <option key={role} value={role}>
                        {(t.users.roles as Record<string, string>)[role] || role}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setError("");
                      setNewPassword("");
                      setResetUser(user);
                    }}
                  >
                    {t.common.resetPassword}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => revokeSessions(user)}
                  >
                    {t.users.revokeAllSessions}
                  </Button>
                  {locked ? (
                    <Button type="button" variant="secondary" onClick={() => unlockUser(user)}>
                      {t.common.unlock}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant={user.isActive ? "danger" : "primary"}
                    onClick={() => toggleActive(user)}
                    disabled={user.id === currentUserId}
                  >
                    {user.isActive ? t.common.deactivate : t.common.activate}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={!!resetUser}
        title={`${t.users.resetTitle}: ${resetUser?.username || ""}`}
        onClose={() => setResetUser(null)}
      >
        <form onSubmit={resetPassword} className="space-y-4">
          <div>
            <Label htmlFor="reset-password">{t.users.tempPassword}</Label>
            <PasswordInput
              id="reset-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          {error ? <p className="text-sm text-red-700 dark:text-red-400">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setResetUser(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? t.common.saving : t.common.resetPassword}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

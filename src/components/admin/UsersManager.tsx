"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/validators";

export type AdminUser = {
  id: string;
  username: string;
  displayName: string | null;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
};

export function UsersManager({
  users,
  currentUserId,
}: {
  users: AdminUser[];
  currentUserId: string;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [resetUser, setResetUser] = useState<AdminUser | null>(null);
  const [form, setForm] = useState({
    username: "",
    displayName: "",
    password: "",
    role: "admin",
  });
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function createUser(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Create failed");
      return;
    }
    setOpen(false);
    setForm({ username: "", displayName: "", password: "", role: "admin" });
    router.refresh();
  }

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
          <Button
            type="button"
            onClick={() => {
              setError("");
              setOpen(true);
            }}
          >
            {t.users.add}
          </Button>
        }
      />

      {users.length === 0 ? (
        <EmptyState title={t.users.emptyTitle} description={t.users.emptyDesc} />
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          {users.map((user) => {
            const locked =
              !!user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now();
            return (
              <li
                key={user.id}
                className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div>
                  <p className="font-medium text-[var(--text)]">
                    {user.username}
                    {user.id === currentUserId ? (
                      <span className="ml-2 text-xs text-[var(--text-muted)]">
                        ({t.common.you})
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {user.displayName || t.users.noDisplayName} · {user.role}
                    {!user.isActive ? ` · ${t.common.inactive}` : ""}
                    {user.mustChangePassword ? ` · ${t.common.mustChangePassword}` : ""}
                    {locked ? ` · ${t.common.locked}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {t.common.lastLogin}:{" "}
                    {user.lastLoginAt ? formatDate(user.lastLoginAt) : t.common.never} ·{" "}
                    {t.common.created} {formatDate(user.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm"
                    value={user.role}
                    onChange={(e) => changeRole(user, e.target.value)}
                    disabled={user.id === currentUserId}
                  >
                    {(["superadmin", "admin", "it", "hr", "security"] as const).map(
                      (role) => (
                        <option key={role} value={role}>
                          {(t.users.roles as Record<string, string>)[role] || role}
                        </option>
                      ),
                    )}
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

      <Modal open={open} title={t.users.addTitle} onClose={() => setOpen(false)}>
        <form onSubmit={createUser} className="space-y-4">
          <div>
            <Label htmlFor="new-username">{t.auth.username}</Label>
            <Input
              id="new-username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="new-display">{t.users.displayName}</Label>
            <Input
              id="new-display"
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="new-role">{t.users.role}</Label>
            <select
              id="new-role"
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              {(["superadmin", "admin", "it", "hr", "security"] as const).map(
                (role) => (
                  <option key={role} value={role}>
                    {(t.users.roles as Record<string, string>)[role] || role}
                  </option>
                ),
              )}
            </select>
          </div>
          <div>
            <Label htmlFor="new-password">{t.users.tempPassword}</Label>
            <PasswordInput
              id="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t.common.passwordPolicy} {t.users.tempPasswordHint}
            </p>
          </div>
          {error ? <p className="text-sm text-red-700 dark:text-red-400">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? t.common.creating : t.common.create}
            </Button>
          </div>
        </form>
      </Modal>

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

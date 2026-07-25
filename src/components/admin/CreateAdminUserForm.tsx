"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { PageHeader } from "@/components/ui/PageHeader";
import type { Permission } from "@/lib/permissions";
import {
  assignableRoles as rolesForActor,
  grantableExtraPermissions,
} from "@/lib/role-policy";

export function CreateAdminUserForm({
  actorRole,
}: {
  actorRole: string;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const assignableRoles = useMemo(() => rolesForActor(actorRole), [actorRole]);
  const grantablePerms = useMemo(
    () => grantableExtraPermissions(actorRole),
    [actorRole],
  );
  const defaultRole = assignableRoles[0] || "it";

  const [mode, setMode] = useState<"create" | "invite">("invite");
  const [form, setForm] = useState({
    username: "",
    displayName: "",
    email: "",
    department: "",
    password: "",
    role: defaultRole as string,
    expiresAt: "",
  });
  const [extraPermissions, setExtraPermissions] = useState<Permission[]>([]);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  function togglePerm(p: Permission) {
    setExtraPermissions((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        username: form.username,
        displayName: form.displayName,
        email: form.email || undefined,
        department: form.department || undefined,
        password: mode === "create" ? form.password : undefined,
        role: form.role,
        expiresAt: form.expiresAt || null,
        extraPermissions,
      }),
    });
    setLoading(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Create failed");
      return;
    }

    if (mode === "invite") {
      if (data.emailSent) {
        setInfo(t.users.inviteSent);
        setTimeout(() => {
          router.push("/admin/users");
          router.refresh();
        }, 1200);
      } else {
        setInfo(
          `${t.users.inviteLinkFallback}: ${data.inviteUrl || ""}${
            data.mailError ? ` (${data.mailError})` : ""
          }`,
        );
      }
      return;
    }

    router.push("/admin/users");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={t.users.addTitle}
        description={t.users.addDescription}
        actions={
          <Link href="/admin/users">
            <Button type="button" variant="secondary">
              {t.users.backToList}
            </Button>
          </Link>
        }
      />

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={mode === "invite" ? "primary" : "secondary"}
            onClick={() => setMode("invite")}
          >
            {t.users.modeInvite}
          </Button>
          <Button
            type="button"
            variant={mode === "create" ? "primary" : "secondary"}
            onClick={() => setMode("create")}
          >
            {t.users.modeCreate}
          </Button>
        </div>

        <div>
          <Label htmlFor="new-username">{t.auth.username}</Label>
          <Input
            id="new-username"
            autoComplete="username"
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
          <Label htmlFor="new-email">{t.users.email}</Label>
          <Input
            id="new-email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required={mode === "invite"}
          />
        </div>
        <div>
          <Label htmlFor="new-dept">{t.users.department}</Label>
          <Input
            id="new-dept"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="new-role">{t.users.role}</Label>
          <select
            id="new-role"
            className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            {assignableRoles.map((role) => (
              <option key={role} value={role}>
                {(t.users.roles as Record<string, string>)[role] || role}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="new-expires">{t.users.accountExpires}</Label>
          <Input
            id="new-expires"
            type="date"
            value={form.expiresAt}
            onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
          />
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t.users.accountExpiresHint}
          </p>
        </div>

        {mode === "create" ? (
          <div>
            <Label htmlFor="new-password">{t.users.tempPassword}</Label>
            <PasswordInput
              id="new-password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t.common.passwordPolicy} {t.users.tempPasswordHint}
            </p>
          </div>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">{t.users.inviteHint}</p>
        )}

        <fieldset className="rounded-md border border-[var(--border)] p-3">
          <legend className="px-1 text-sm font-medium text-[var(--text)]">
            {t.users.extraPermissions}
          </legend>
          <p className="mb-2 text-xs text-[var(--text-muted)]">
            {t.users.extraPermissionsHint}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {grantablePerms.map((p) => (
              <label key={p} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={extraPermissions.includes(p)}
                  onChange={() => togglePerm(p)}
                />
                <span>{(t.users.permissionLabels as Record<string, string>)[p] || p}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {error ? (
          <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
        ) : null}
        {info ? (
          <p className="break-all text-sm text-emerald-700 dark:text-emerald-400">
            {info}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Link href="/admin/users">
            <Button type="button" variant="secondary">
              {t.common.cancel}
            </Button>
          </Link>
          <Button type="submit" disabled={loading}>
            {loading
              ? t.common.creating
              : mode === "invite"
                ? t.users.sendInvite
                : t.common.create}
          </Button>
        </div>
      </form>
    </div>
  );
}

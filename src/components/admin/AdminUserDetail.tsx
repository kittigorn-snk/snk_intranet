"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import type { Permission } from "@/lib/permissions";
import { grantableExtraPermissions } from "@/lib/role-policy";
import { formatDate } from "@/lib/validators";

type Detail = {
  user: {
    id: string;
    username: string;
    displayName: string | null;
    role: string;
    department: string | null;
    email: string | null;
    isActive: boolean;
    mustChangePassword: boolean;
    lastLoginAt: string | null;
    lastLoginIp: string | null;
    expiresAt: string | null;
    passwordChangedAt: string | null;
    totpEnabled: boolean;
    extraPermissions: string | null;
    createdAt: string;
  };
  sessions: {
    id: string;
    ip: string | null;
    userAgent: string | null;
    createdAt: string;
    lastSeenAt: string;
  }[];
  audit: {
    id: string;
    action: string;
    summary: string;
    actorName: string | null;
    ip: string | null;
    createdAt: string;
  }[];
  groups: { id: string; name: string }[];
  sso: { id: string; provider: string; email: string | null; createdAt: string }[];
};

function parseExtra(raw: string | null): Permission[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? (v as Permission[]) : [];
  } catch {
    return [];
  }
}

export function AdminUserDetail({
  detail,
  actorRole,
  currentUserId,
  availableGroups = [],
}: {
  detail: Detail;
  actorRole: string;
  currentUserId: string;
  availableGroups?: { id: string; name: string }[];
}) {
  const { t } = useLocale();
  const router = useRouter();
  const grantablePerms = useMemo(
    () => grantableExtraPermissions(actorRole),
    [actorRole],
  );
  const [user, setUser] = useState(detail.user);
  const [sessions, setSessions] = useState(detail.sessions);
  const [extra, setExtra] = useState<Permission[]>(
    parseExtra(detail.user.extraPermissions),
  );
  const [department, setDepartment] = useState(user.department || "");
  const [email, setEmail] = useState(user.email || "");
  const [displayName, setDisplayName] = useState(user.displayName || "");
  const [groupIds, setGroupIds] = useState(
    detail.groups.map((g) => g.id),
  );
  const [expiresAt, setExpiresAt] = useState(
    user.expiresAt ? user.expiresAt.slice(0, 10) : "",
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const canEditSuper =
    actorRole === "superadmin" || user.role !== "superadmin";

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch("/api/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: user.id,
        displayName,
        department,
        email,
        expiresAt: expiresAt || null,
        extraPermissions: extra,
        groupIds,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Update failed");
      return;
    }
    setUser((u) => ({
      ...u,
      displayName: data.displayName,
      department: data.department,
      email: data.email,
      expiresAt: data.expiresAt,
      extraPermissions: data.extraPermissions,
    }));
    setMessage(t.common.saved);
    router.refresh();
  }

  async function revokeAll() {
    if (!confirm(t.users.confirmRevokeAll)) return;
    const res = await fetch("/api/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: user.id, revokeSessions: true }),
    });
    if (res.ok) {
      setSessions([]);
      setMessage(t.users.sessionsRevoked);
      if (user.id === currentUserId) {
        window.location.href = "/admin/login";
      }
      router.refresh();
    }
  }

  async function revokeOne(sessionId: string) {
    const res = await fetch(`/api/users/${user.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
    if (res.ok) {
      setSessions((s) => s.filter((x) => x.id !== sessionId));
      router.refresh();
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={user.username}
        description={t.users.detailDescription}
        actions={
          <Link href="/admin/users">
            <Button type="button" variant="secondary">
              {t.users.backToList}
            </Button>
          </Link>
        }
      />

      <div className="grid gap-2 text-sm text-[var(--text-muted)] md:grid-cols-2">
        <p>
          {t.users.role}:{" "}
          <span className="text-[var(--text)]">
            {(t.users.roles as Record<string, string>)[user.role] || user.role}
          </span>
        </p>
        <p>
          2FA:{" "}
          <span className="text-[var(--text)]">
            {user.totpEnabled ? t.common.enabled : t.common.disabled}
          </span>
        </p>
        <p>
          {t.common.lastLogin}:{" "}
          {user.lastLoginAt ? formatDate(user.lastLoginAt) : t.common.never}
          {user.lastLoginIp ? ` · ${user.lastLoginIp}` : ""}
        </p>
        <p>
          {t.users.passwordChangedAt}:{" "}
          {user.passwordChangedAt
            ? formatDate(user.passwordChangedAt)
            : t.common.never}
        </p>
        <p>
          {t.users.groups}:{" "}
          {detail.groups.length
            ? detail.groups.map((g) => g.name).join(", ")
            : "—"}
        </p>
        <p>
          SSO:{" "}
          {detail.sso.length
            ? detail.sso.map((s) => s.provider).join(", ")
            : "—"}
        </p>
      </div>

      {canEditSuper ? (
        <form
          onSubmit={saveProfile}
          className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <h2 className="font-medium text-[var(--text)]">{t.users.profileSection}</h2>
          <div>
            <Label htmlFor="displayName">{t.users.displayName}</Label>
            <Input
              id="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="dept">{t.users.department}</Label>
            <Input
              id="dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder={t.users.departmentPlaceholder}
            />
          </div>
          {availableGroups.length > 0 ? (
            <fieldset className="rounded-md border border-[var(--border)] p-3">
              <legend className="px-1 text-sm font-medium">
                {t.users.workGroups}
              </legend>
              <p className="mb-2 text-xs text-[var(--text-muted)]">
                {t.users.workGroupsHint}
              </p>
              <div className="space-y-2">
                {availableGroups.map((group) => (
                  <label
                    key={group.id}
                    className="flex items-center gap-2 text-sm text-[var(--text)]"
                  >
                    <input
                      type="checkbox"
                      checked={groupIds.includes(group.id)}
                      onChange={() =>
                        setGroupIds((prev) =>
                          prev.includes(group.id)
                            ? prev.filter((id) => id !== group.id)
                            : [...prev, group.id],
                        )
                      }
                    />
                    {group.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <div>
            <Label htmlFor="email">{t.users.email}</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="expires">{t.users.accountExpires}</Label>
            <Input
              id="expires"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </div>
          <fieldset className="rounded-md border border-[var(--border)] p-3">
            <legend className="px-1 text-sm font-medium">
              {t.users.extraPermissions}
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {grantablePerms.map((p) => (
                <label key={p} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={extra.includes(p)}
                    onChange={() =>
                      setExtra((prev) =>
                        prev.includes(p)
                          ? prev.filter((x) => x !== p)
                          : [...prev, p],
                      )
                    }
                  />
                  <span>
                    {(t.users.permissionLabels as Record<string, string>)[p] || p}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {error ? (
            <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
          ) : null}
          {message ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-400">
              {message}
            </p>
          ) : null}
          <Button type="submit">{t.common.save}</Button>
        </form>
      ) : null}

      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-medium text-[var(--text)]">{t.users.sessions}</h2>
          <Button type="button" variant="danger" onClick={revokeAll}>
            {t.users.revokeAllSessions}
          </Button>
        </div>
        {sessions.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">{t.users.noSessions}</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="flex flex-col gap-2 py-3 text-sm md:flex-row md:items-center md:justify-between"
              >
                <div>
                  <p className="text-[var(--text)]">{s.ip || "—"}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {s.userAgent || "—"}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {formatDate(s.lastSeenAt)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => revokeOne(s.id)}
                >
                  {t.users.revokeSession}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="mb-3 font-medium text-[var(--text)]">{t.users.history}</h2>
        {detail.audit.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">{t.audit.emptyDesc}</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {detail.audit.map((a) => (
              <li key={a.id} className="py-3 text-sm">
                <p className="font-medium text-[var(--text)]">{a.action}</p>
                <p className="text-[var(--text-muted)]">{a.summary}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {formatDate(a.createdAt)}
                  {a.actorName ? ` · ${a.actorName}` : ""}
                  {a.ip ? ` · ${a.ip}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

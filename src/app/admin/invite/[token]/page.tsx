"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Label } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";

export default function AcceptInvitePage() {
  const { t } = useLocale();
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params.token;
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/invites/${token}`);
      const data = await res.json().catch(() => ({}));
      if (cancelled) return;
      if (!res.ok) {
        setError(data.error || t.users.inviteInvalid);
        return;
      }
      setUsername(data.username || "");
      setEmail(data.email || "");
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [token, t.users.inviteInvalid]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch(`/api/invites/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setLoading(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Failed");
      return;
    }
    router.push("/admin/login");
  }

  return (
    <div className="mx-auto max-w-md">
      <PageHeader
        title={t.users.acceptInviteTitle}
        description={t.users.acceptInviteDesc}
      />
      {!ready && !error ? (
        <p className="text-sm text-[var(--text-muted)]">{t.common.loading}</p>
      ) : null}
      {ready ? (
        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <p className="text-sm text-[var(--text-muted)]">
            {t.auth.username}:{" "}
            <span className="font-medium text-[var(--text)]">{username}</span>
          </p>
          <p className="text-sm text-[var(--text-muted)]">
            {t.users.email}:{" "}
            <span className="font-medium text-[var(--text)]">{email}</span>
          </p>
          <div>
            <Label htmlFor="pw">{t.users.setPassword}</Label>
            <PasswordInput
              id="pw"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t.common.passwordPolicy}
            </p>
          </div>
          {error ? (
            <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
          ) : null}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t.common.saving : t.users.activateAccount}
          </Button>
        </form>
      ) : error ? (
        <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
      ) : null}
    </div>
  );
}

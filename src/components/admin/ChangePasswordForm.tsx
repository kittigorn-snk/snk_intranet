"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { PageHeader } from "@/components/ui/PageHeader";
import { TotpSetupForm } from "@/components/admin/TotpSetupForm";

export function ChangePasswordForm({
  forced,
  forcedTotp = false,
}: {
  forced?: boolean;
  forcedTotp?: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError(t.account.mismatch);
      return;
    }

    setLoading(true);
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not change password");
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setSuccess(t.account.success);
    router.refresh();
    if (forced) {
      router.push("/");
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <PageHeader
        title={t.account.title}
        description={forced ? t.account.forcedDesc : t.account.normalDesc}
      />
      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <div>
          <Label htmlFor="current">{t.account.current}</Label>
          <PasswordInput
            id="current"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="next">{t.account.newPassword}</Label>
          <PasswordInput
            id="next"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t.common.passwordPolicy}</p>
        </div>
        <div>
          <Label htmlFor="confirm">{t.account.confirm}</Label>
          <PasswordInput
            id="confirm"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
        </div>
        {error ? <p className="text-sm text-red-700 dark:text-red-400">{error}</p> : null}
        {success ? <p className="text-sm text-green-700 dark:text-green-400">{success}</p> : null}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? t.common.saving : t.common.updatePassword}
        </Button>
      </form>
      {forcedTotp ? (
        <p className="mt-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
          {t.security.mustSetup2faBanner}
        </p>
      ) : null}
      {!forced || forcedTotp ? <TotpSetupForm /> : null}
    </div>
  );
}

"use client";

import { FormEvent, useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import type { AdminLoginMode } from "@/lib/auth-settings";

export function SecuritySettingsForm() {
  const { t } = useLocale();
  const [mode, setMode] = useState<AdminLoginMode>("password");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/admin/security-settings")
      .then(async (res) => {
        if (!res.ok) throw new Error("load failed");
        return res.json();
      })
      .then((data) => {
        if (data.adminLoginMode === "password_2fa" || data.adminLoginMode === "password") {
          setMode(data.adminLoginMode);
        }
      })
      .catch(() => setError(t.security.loadFailed))
      .finally(() => setLoading(false));
  }, [t.security.loadFailed]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const res = await fetch("/api/admin/security-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminLoginMode: mode }),
    });

    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || t.security.saveFailed);
      return;
    }

    setSuccess(t.security.saved);
  }

  if (loading) {
    return <p className="text-sm text-[var(--text-muted)]">{t.common.loading}</p>;
  }

  return (
    <div>
      <PageHeader
        title={t.security.title}
        description={t.security.description}
      />
      <form
        onSubmit={onSubmit}
        className="max-w-xl space-y-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold text-[var(--text)]">
            {t.security.loginModeLabel}
          </legend>
          <p className="text-sm text-[var(--text-muted)]">{t.security.loginModeHelp}</p>

          <label className="flex cursor-pointer gap-3 rounded-md border border-[var(--border)] p-4 has-[:checked]:border-[var(--brand-navy)] has-[:checked]:bg-[var(--surface-muted)]">
            <input
              type="radio"
              name="adminLoginMode"
              value="password"
              checked={mode === "password"}
              onChange={() => setMode("password")}
              className="mt-1"
            />
            <span>
              <span className="block font-medium text-[var(--text)]">
                {t.security.modePassword}
              </span>
              <span className="mt-1 block text-sm text-[var(--text-muted)]">
                {t.security.modePasswordDesc}
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer gap-3 rounded-md border border-[var(--border)] p-4 has-[:checked]:border-[var(--brand-navy)] has-[:checked]:bg-[var(--surface-muted)]">
            <input
              type="radio"
              name="adminLoginMode"
              value="password_2fa"
              checked={mode === "password_2fa"}
              onChange={() => setMode("password_2fa")}
              className="mt-1"
            />
            <span>
              <span className="block font-medium text-[var(--text)]">
                {t.security.modePassword2fa}
              </span>
              <span className="mt-1 block text-sm text-[var(--text-muted)]">
                {t.security.modePassword2faDesc}
              </span>
            </span>
          </label>
        </fieldset>

        {error ? (
          <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
        ) : null}
        {success ? (
          <p className="text-sm text-green-700 dark:text-green-400">{success}</p>
        ) : null}

        <Button type="submit" disabled={saving}>
          {saving ? t.common.saving : t.common.save}
        </Button>
      </form>
    </div>
  );
}

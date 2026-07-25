"use client";

import { FormEvent, useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";

type Settings = {
  email: string;
  telegramChatId: string;
  notifyEmail: boolean;
  notifyTelegram: boolean;
  notifyOnLogin: boolean;
  notifyDigest: boolean;
  telegramConfigured: boolean;
  smtpConfigured: boolean;
};

export function NotificationSettingsForm() {
  const { t } = useLocale();
  const [form, setForm] = useState<Settings>({
    email: "",
    telegramChatId: "",
    notifyEmail: false,
    notifyTelegram: false,
    notifyOnLogin: true,
    notifyDigest: false,
    telegramConfigured: false,
    smtpConfigured: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/admin/notification-settings")
      .then(async (res) => {
        if (!res.ok) throw new Error("load failed");
        return res.json();
      })
      .then((data) => {
        setForm({
          email: data.email || "",
          telegramChatId: data.telegramChatId || "",
          notifyEmail: !!data.notifyEmail,
          notifyTelegram: !!data.notifyTelegram,
          notifyOnLogin: data.notifyOnLogin !== false,
          notifyDigest: !!data.notifyDigest,
          telegramConfigured: !!data.telegramConfigured,
          smtpConfigured: !!data.smtpConfigured,
        });
      })
      .catch(() => setError(t.notify.loadFailed))
      .finally(() => setLoading(false));
  }, [t.notify.loadFailed]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const res = await fetch("/api/admin/notification-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.email,
        telegramChatId: form.telegramChatId,
        notifyEmail: form.notifyEmail,
        notifyTelegram: form.notifyTelegram,
        notifyOnLogin: form.notifyOnLogin,
        notifyDigest: form.notifyDigest,
      }),
    });

    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || t.notify.saveFailed);
      return;
    }

    setSuccess(t.notify.saveSuccess);
  }

  async function onTest() {
    setTesting(true);
    setError("");
    setSuccess("");
    const res = await fetch("/api/admin/notification-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "test" }),
    });
    setTesting(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || t.notify.testFailed);
      return;
    }
    setSuccess(`${t.notify.testSuccess}${data.detail ? ` (${data.detail})` : ""}`);
  }

  if (loading) {
    return <p className="text-sm text-[color:var(--text-muted)]">{t.notify.loading}</p>;
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title={t.notify.title} description={t.notify.description} />

      <div className="mb-5 space-y-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-muted)] px-4 py-3 text-sm text-[color:var(--text-muted)]">
        <p>
          {t.notify.telegramStatus}:{" "}
          <span className="font-medium text-[color:var(--text)]">
            {form.telegramConfigured ? t.notify.ready : t.notify.notConfigured}
          </span>
        </p>
        <p>
          {t.notify.smtpStatus}:{" "}
          <span className="font-medium text-[color:var(--text)]">
            {form.smtpConfigured ? t.notify.ready : t.notify.notConfigured}
          </span>
        </p>
        <p>{t.notify.hint}</p>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] p-6"
      >
        <label className="flex items-start gap-2 text-sm text-[color:var(--text)]">
          <input
            type="checkbox"
            className="mt-1"
            checked={form.notifyEmail}
            onChange={(e) => setForm({ ...form, notifyEmail: e.target.checked })}
          />
          <span>{t.notify.enableEmail}</span>
        </label>
        <div>
          <Label htmlFor="notify-email">{t.notify.email}</Label>
          <Input
            id="notify-email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="admin@example.com"
          />
        </div>

        <label className="flex items-start gap-2 text-sm text-[color:var(--text)]">
          <input
            type="checkbox"
            className="mt-1"
            checked={form.notifyTelegram}
            onChange={(e) => setForm({ ...form, notifyTelegram: e.target.checked })}
          />
          <span>{t.notify.enableTelegram}</span>
        </label>
        <label className="flex items-start gap-2 text-sm text-[color:var(--text)]">
          <input
            type="checkbox"
            className="mt-1"
            checked={form.notifyOnLogin}
            onChange={(e) => setForm({ ...form, notifyOnLogin: e.target.checked })}
          />
          <span>{t.notify.enableOnLogin}</span>
        </label>
        <label className="flex items-start gap-2 text-sm text-[color:var(--text)]">
          <input
            type="checkbox"
            className="mt-1"
            checked={form.notifyDigest}
            onChange={(e) => setForm({ ...form, notifyDigest: e.target.checked })}
          />
          <span>{t.notify.enableDigest}</span>
        </label>
        <div>
          <Label htmlFor="notify-telegram">{t.notify.telegramChatId}</Label>
          <Input
            id="notify-telegram"
            value={form.telegramChatId}
            onChange={(e) => setForm({ ...form, telegramChatId: e.target.value })}
            placeholder="123456789"
          />
          <p className="mt-1 text-xs text-[color:var(--text-muted)]">
            {t.notify.telegramHint}
          </p>
        </div>

        {error ? <p className="text-sm text-red-700 dark:text-red-400">{error}</p> : null}
        {success ? (
          <p className="text-sm text-green-700 dark:text-green-400">{success}</p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? t.common.saving : t.common.save}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={onTest}
            disabled={testing || (!form.notifyEmail && !form.notifyTelegram)}
          >
            {testing ? t.notify.testing : t.notify.test}
          </Button>
        </div>
      </form>
    </div>
  );
}

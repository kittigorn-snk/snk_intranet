"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";

export function TotpSetupForm() {
  const { t } = useLocale();
  const router = useRouter();
  const [enabled, setEnabled] = useState(false);
  const [secret, setSecret] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/totp")
      .then((r) => r.json())
      .then((d) => setEnabled(!!d.enabled))
      .catch(() => undefined);
  }, []);

  async function startSetup() {
    setError("");
    setMessage("");
    setShowManual(false);
    const res = await fetch("/api/auth/totp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setup" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Failed");
      return;
    }
    setSecret(data.secret || "");
    setQrDataUrl(data.qrDataUrl || "");
  }

  async function enable(e: FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/totp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "enable", code }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Failed");
      return;
    }
    setEnabled(true);
    setSecret("");
    setQrDataUrl("");
    setCode("");
    setMessage(t.users.totpEnabled);
    router.refresh();
  }

  async function disable(e: FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/totp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disable", code }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Failed");
      return;
    }
    setEnabled(false);
    setCode("");
    setMessage(t.users.totpDisabled);
    router.refresh();
  }

  return (
    <div className="mt-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
      <h2 className="font-medium text-[var(--text)]">{t.users.totpTitle}</h2>
      <p className="mt-1 text-sm text-[var(--text-muted)]">{t.users.totpDesc}</p>
      <p className="mt-2 text-sm">
        {t.common.status}:{" "}
        <strong>{enabled ? t.common.enabled : t.common.disabled}</strong>
      </p>

      {!enabled ? (
        <div className="mt-4 space-y-3">
          {!secret ? (
            <Button type="button" onClick={startSetup}>
              {t.users.totpStart}
            </Button>
          ) : (
            <form onSubmit={enable} className="space-y-4">
              <div className="rounded-md border border-[var(--border)] bg-white p-4 dark:bg-[var(--surface-muted)]">
                <p className="mb-3 text-sm text-[var(--text-muted)]">
                  {t.users.totpScanHint}
                </p>
                {qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt={t.users.totpQrAlt}
                    width={240}
                    height={240}
                    className="mx-auto rounded-md border border-[var(--border)] bg-white"
                  />
                ) : null}
              </div>

              <div>
                <button
                  type="button"
                  className="text-sm text-[var(--brand-navy)] underline-offset-2 hover:underline dark:text-[var(--brand-accent)]"
                  onClick={() => setShowManual((v) => !v)}
                >
                  {showManual ? t.users.totpHideManual : t.users.totpShowManual}
                </button>
                {showManual ? (
                  <p className="mt-2 break-all rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--text-muted)]">
                    {t.users.totpSecret}: <code>{secret}</code>
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="totp-code">{t.users.totpCode}</Label>
                <Input
                  id="totp-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                />
              </div>
              <Button type="submit">{t.users.totpConfirm}</Button>
            </form>
          )}
        </div>
      ) : (
        <form onSubmit={disable} className="mt-4 space-y-3">
          <div>
            <Label htmlFor="totp-off">{t.users.totpCode}</Label>
            <Input
              id="totp-off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              required
            />
          </div>
          <Button type="submit" variant="danger">
            {t.users.totpDisable}
          </Button>
        </form>
      )}

      {error ? (
        <p className="mt-3 text-sm text-red-700 dark:text-red-400">{error}</p>
      ) : null}
      {message ? (
        <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-400">
          {message}
        </p>
      ) : null}
    </div>
  );
}

"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { PageHeader } from "@/components/ui/PageHeader";

export default function AdminLoginPage() {
  const { t } = useLocale();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [needs2fa, setNeeds2fa] = useState(false);
  const [ssoEnabled, setSsoEnabled] = useState(false);
  const [ssoLabel, setSsoLabel] = useState("SSO");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/auth/login")
      .then((r) => r.json())
      .then((d) => {
        setSsoEnabled(!!d.ssoEnabled);
        if (d.ssoLabel) setSsoLabel(d.ssoLabel);
      })
      .catch(() => undefined);

    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    if (err) setError(`SSO error: ${err}`);
    if (params.get("needs2fa") === "1") {
      setNeeds2fa(true);
      // Drop query so refresh does not re-trigger the banner state alone.
      window.history.replaceState({}, "", "/admin/login");
    }
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (needs2fa) {
      const res = await fetch("/api/auth/login/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: totpCode }),
      });
      setLoading(false);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Login failed");
        return;
      }
      const data = await res.json().catch(() => ({}));
      router.push(
        data?.user?.mustChangePassword || data?.user?.mustSetup2fa
          ? "/admin/account"
          : "/",
      );
      router.refresh();
      return;
    }

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    setLoading(false);
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(data.error || "Login failed");
      return;
    }

    if (data.needs2fa) {
      setNeeds2fa(true);
      return;
    }

    router.push(
      data?.user?.mustChangePassword || data?.user?.mustSetup2fa
        ? "/admin/account"
        : "/",
    );
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-md">
      <PageHeader
        title={needs2fa ? t.users.twoFactorTitle : t.auth.adminLogin}
        description={needs2fa ? t.users.twoFactorDesc : t.auth.loginDesc}
      />
      <form
        onSubmit={onSubmit}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <div className="space-y-4">
          {!needs2fa ? (
            <>
              <div>
                <Label htmlFor="username">{t.auth.username}</Label>
                <Input
                  id="username"
                  name="username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="password">{t.auth.password}</Label>
                <PasswordInput
                  id="password"
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </>
          ) : (
            <div>
              <Label htmlFor="totp">{t.users.totpCode}</Label>
              <Input
                id="totp"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                required
              />
            </div>
          )}
        </div>
        {error ? (
          <p className="mt-3 text-sm text-red-700 dark:text-red-400">{error}</p>
        ) : null}
        <Button type="submit" className="mt-5 w-full" disabled={loading}>
          {loading ? t.auth.signingIn : t.auth.signIn}
        </Button>
        {ssoEnabled && !needs2fa ? (
          <a href="/api/auth/sso" className="mt-3 block">
            <Button type="button" variant="secondary" className="w-full">
              {t.users.ssoSignIn}: {ssoLabel}
            </Button>
          </a>
        ) : null}
      </form>
    </div>
  );
}

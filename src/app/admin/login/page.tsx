"use client";

import { FormEvent, useState } from "react";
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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Login failed");
      return;
    }

    const data = await res.json().catch(() => ({}));
    router.push(data?.user?.mustChangePassword ? "/admin/account" : "/");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-md">
      <PageHeader title={t.auth.adminLogin} description={t.auth.loginDesc} />
      <form
        onSubmit={onSubmit}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <div className="space-y-4">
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
        </div>
        {error ? (
          <p className="mt-3 text-sm text-red-700 dark:text-red-400">{error}</p>
        ) : null}
        <Button type="submit" className="mt-5 w-full" disabled={loading}>
          {loading ? t.auth.signingIn : t.auth.signIn}
        </Button>
      </form>
    </div>
  );
}

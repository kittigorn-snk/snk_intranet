"use client";

import { InputHTMLAttributes, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";

const fieldClass =
  "w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 pr-20 text-sm text-[var(--text)] outline-none ring-[var(--brand-navy)] placeholder:text-[var(--text-muted)] focus:ring-2";

export function PasswordInput({
  className = "",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  const { t } = useLocale();

  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        className={`${fieldClass} ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 right-1 my-1 rounded px-2.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
        aria-label={visible ? t.auth.hidePassword : t.auth.showPassword}
      >
        {visible ? t.auth.hidePassword : t.auth.showPassword}
      </button>
    </div>
  );
}

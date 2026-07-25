"use client";

import { useLocale } from "@/components/i18n/LocaleProvider";

export function LanguageToggle() {
  const { locale, setLocale, t } = useLocale();

  const base =
    "px-3 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--brand-navy)]";

  return (
    <div
      className="inline-flex overflow-hidden rounded-md border border-[color:var(--border)] bg-[color:var(--surface)]"
      role="group"
      aria-label={t.topbar.language}
    >
      <button
        type="button"
        className={`${base} ${
          locale === "th"
            ? "bg-[color:var(--control-selected-bg)] text-[color:var(--control-selected-text)]"
            : "bg-transparent text-[color:var(--text)] hover:bg-[color:var(--surface-muted)]"
        }`}
        onClick={() => setLocale("th")}
        aria-pressed={locale === "th"}
      >
        TH
      </button>
      <button
        type="button"
        className={`${base} ${
          locale === "en"
            ? "bg-[color:var(--control-selected-bg)] text-[color:var(--control-selected-text)]"
            : "bg-transparent text-[color:var(--text)] hover:bg-[color:var(--surface-muted)]"
        }`}
        onClick={() => setLocale("en")}
        aria-pressed={locale === "en"}
      >
        EN
      </button>
    </div>
  );
}

"use client";

import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { t } = useLocale();

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 py-3 backdrop-blur md:px-8">
      <Button
        variant="secondary"
        type="button"
        className="md:hidden"
        onClick={onMenuClick}
        aria-label={t.topbar.openNav}
      >
        {t.topbar.menu}
      </Button>
      <p className="hidden text-sm text-[var(--text-muted)] md:block">
        {t.topbar.tagline}
      </p>
      <div className="flex items-center gap-2">
        <LanguageToggle />
        <ThemeToggle />
      </div>
    </header>
  );
}

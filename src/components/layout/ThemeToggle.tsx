"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useTheme } from "@/components/layout/ThemeProvider";
import { Button } from "@/components/ui/Button";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { t } = useLocale();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <Button variant="secondary" type="button" aria-hidden className="min-w-28">
        {t.topbar.lightMode}
      </Button>
    );
  }

  const isDark = theme === "dark";

  return (
    <Button
      variant="secondary"
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? t.topbar.lightMode : t.topbar.darkMode}
      className="min-w-28"
    >
      {isDark ? t.topbar.lightMode : t.topbar.darkMode}
    </Button>
  );
}

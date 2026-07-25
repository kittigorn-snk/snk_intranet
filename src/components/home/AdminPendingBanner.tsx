"use client";

import Link from "next/link";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { PendingCounts } from "@/lib/pending";

export function AdminPendingBanner({ pending }: { pending: PendingCounts }) {
  const { t } = useLocale();

  if (!pending || pending.total <= 0) return null;

  return (
    <section className="rounded-lg border border-amber-300 bg-amber-50 px-5 py-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
      <p className="font-semibold">{t.home.pendingTitle}</p>
      <p className="mt-1 text-sm opacity-90">{t.home.pendingDesc}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <Link
          href="/wifi"
          className="rounded-md bg-white/80 px-3 py-1.5 font-medium text-amber-950 hover:bg-white dark:bg-black/20 dark:text-amber-50"
        >
          {t.nav.wifi}: {pending.wifi}
        </Link>
        <Link
          href="/cctv"
          className="rounded-md bg-white/80 px-3 py-1.5 font-medium text-amber-950 hover:bg-white dark:bg-black/20 dark:text-amber-50"
        >
          {t.nav.cctv}: {pending.cctv}
        </Link>
        <Link
          href="/feedback"
          className="rounded-md bg-white/80 px-3 py-1.5 font-medium text-amber-950 hover:bg-white dark:bg-black/20 dark:text-amber-50"
        >
          {t.nav.feedback}: {pending.feedback}
        </Link>
        <Link
          href="/chat"
          className="rounded-md bg-white/80 px-3 py-1.5 font-medium text-amber-950 hover:bg-white dark:bg-black/20 dark:text-amber-50"
        >
          {t.nav.chat}: {pending.chat}
        </Link>
      </div>
    </section>
  );
}

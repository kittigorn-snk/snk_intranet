"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import type {
  HealthCheckItem,
  HealthStatus,
  SystemHealthReport,
} from "@/lib/system-health";

function statusClass(status: HealthStatus) {
  if (status === "ok") {
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
  }
  if (status === "warn") {
    return "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200";
  }
  return "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300";
}

function StatusBadge({
  status,
  labels,
}: {
  status: HealthStatus;
  labels: { ok: string; warn: string; error: string };
}) {
  return (
    <span
      className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(status)}`}
    >
      {labels[status]}
    </span>
  );
}

function checkTitle(
  id: string,
  titles: Record<string, string>,
): string {
  return titles[id] || id;
}

export function SystemHealthPanel({ report }: { report: SystemHealthReport }) {
  const { t, locale } = useLocale();
  const router = useRouter();
  const copy = t.health;
  const statusLabels = {
    ok: copy.statusOk,
    warn: copy.statusWarn,
    error: copy.statusError,
  };

  const checkedLabel = new Date(report.checkedAt).toLocaleString(
    locale === "th" ? "th-TH" : "en-GB",
  );

  return (
    <div>
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          <Button type="button" variant="secondary" onClick={() => router.refresh()}>
            {copy.refresh}
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2 text-sm text-[var(--text-muted)]">
        <span>
          {copy.checkedAt}: {checkedLabel}
        </span>
        <span>·</span>
        <span>
          {copy.summaryOk}: {report.summary.ok}
        </span>
        <span>
          {copy.summaryWarn}: {report.summary.warn}
        </span>
        <span>
          {copy.summaryError}: {report.summary.error}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          <div className="border-b border-[var(--border)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[var(--text)]">
              {copy.envTitle}
            </h2>
          </div>
          <ul className="divide-y divide-[var(--border)]">
            {report.checks.map((item: HealthCheckItem) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--text)]">
                    {checkTitle(item.id, copy.checkTitles)}
                  </p>
                  <p className="mt-0.5 break-all text-xs text-[var(--text-muted)]">
                    {localizeDetail(item, copy)}
                  </p>
                </div>
                <StatusBadge status={item.status} labels={statusLabels} />
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-6">
          <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            <div className="border-b border-[var(--border)] px-4 py-3">
              <h2 className="text-sm font-semibold text-[var(--text)]">
                {copy.tablesTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {copy.tablesTotal
                  .replace("{ok}", String(report.tables.filter((t) => t.count !== null).length))
                  .replace("{total}", String(report.tableExpected))}
              </p>
            </div>
            {report.tables.length === 0 ? (
              <p className="px-4 py-6 text-sm text-[var(--text-muted)]">
                {copy.tablesUnavailable}
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {report.tables.map((row) => (
                  <li
                    key={row.name}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                  >
                    <span className="font-mono text-[var(--text)]">{row.name}</span>
                    <span className="text-[var(--text-muted)]">
                      {row.count === null
                        ? "—"
                        : `${row.count} ${copy.rows}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            <div className="border-b border-[var(--border)] px-4 py-3">
              <h2 className="text-sm font-semibold text-[var(--text)]">
                {copy.tipsTitle}
              </h2>
            </div>
            <ul className="list-disc space-y-2 px-4 py-3 pl-8 text-sm text-[var(--text-muted)]">
              {copy.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

function localizeDetail(
  item: HealthCheckItem,
  copy: {
    detailWritable: string;
    detailNotWritable: string;
    detailConfigured: string;
    detailNotConfigured: string;
    detailReady: string;
    detailNoChannel: string;
    detailEnabled: string;
    detailDisabled: string;
    detailOn: string;
    detailOff: string;
    detailMissing: string;
    detailNoAgent: string;
    detailNoBackups: string;
  },
) {
  const map: Record<string, string> = {
    writable: copy.detailWritable,
    "not writable": copy.detailNotWritable,
    configured: copy.detailConfigured,
    "not configured": copy.detailNotConfigured,
    ready: copy.detailReady,
    "no channel configured": copy.detailNoChannel,
    enabled: copy.detailEnabled,
    disabled: copy.detailDisabled,
    on: copy.detailOn,
    off: copy.detailOff,
    missing: copy.detailMissing,
    "no agent connected": copy.detailNoAgent,
    "no backups found": copy.detailNoBackups,
    "backups/ missing or unreadable": copy.detailNoBackups,
  };
  return map[item.detail] || item.detail;
}

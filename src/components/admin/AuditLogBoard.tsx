"use client";

import { useLocale } from "@/components/i18n/LocaleProvider";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/validators";

export type AuditItem = {
  id: string;
  actorName: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  summary: string;
  ip: string | null;
  createdAt: string;
};

export function AuditLogBoard({ items }: { items: AuditItem[] }) {
  const { t } = useLocale();

  return (
    <div className="space-y-6">
      <PageHeader title={t.audit.title} description={t.audit.description} />

      {items.length === 0 ? (
        <EmptyState title={t.audit.emptyTitle} description={t.audit.emptyDesc} />
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          {items.map((item) => (
            <li key={item.id} className="px-4 py-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-[var(--text)]">
                  {item.action}
                </span>
                <span className="text-[var(--text-muted)]">{item.entity}</span>
                <span className="text-xs text-[var(--text-muted)]">
                  {formatDate(item.createdAt)}
                </span>
              </div>
              <p className="mt-1 text-sm text-[var(--text)]">{item.summary}</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {item.actorName || "-"}
                {item.ip ? ` · IP ${item.ip}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

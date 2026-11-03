"use client";

import { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";

type BackupItem = {
  id: string;
  createdAt: string;
  sqlBytes: number;
  uploadsBytes: number;
  totalBytes: number;
  hasSql: boolean;
  hasUploads: boolean;
};

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function BackupsManager() {
  const { t, locale } = useLocale();
  const copy = t.backups;
  const [items, setItems] = useState<BackupItem[]>([]);
  const [keepDays, setKeepDays] = useState(14);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    const res = await fetch("/api/admin/backups");
    if (!res.ok) throw new Error("load failed");
    const data = await res.json();
    setItems(Array.isArray(data.items) ? data.items : []);
    if (typeof data.keepDays === "number") setKeepDays(data.keepDays);
  }, []);

  useEffect(() => {
    load()
      .catch(() => setError(copy.loadFailed))
      .finally(() => setLoading(false));
  }, [load, copy.loadFailed]);

  async function runBackup() {
    setCreating(true);
    setError("");
    const res = await fetch("/api/admin/backups", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setCreating(false);
    if (!res.ok) {
      setError(typeof data.error === "string" ? data.error : copy.createFailed);
      return;
    }
    await load().catch(() => undefined);
    await Swal.fire({
      icon: "success",
      title: copy.createOk,
      text: data.id ? String(data.id) : "",
    });
  }

  async function remove(id: string) {
    const confirm = await Swal.fire({
      icon: "warning",
      title: copy.deleteConfirmTitle,
      text: copy.deleteConfirmBody,
      showCancelButton: true,
      confirmButtonText: t.common.delete,
      cancelButtonText: t.common.cancel,
    });
    if (!confirm.isConfirmed) return;

    const res = await fetch(`/api/admin/backups/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(typeof data.error === "string" ? data.error : copy.deleteFailed);
      return;
    }
    await load().catch(() => undefined);
  }

  const dateLocale = locale === "th" ? "th-TH" : "en-GB";

  return (
    <div>
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          <Button type="button" onClick={runBackup} disabled={creating}>
            {creating ? copy.creating : copy.create}
          </Button>
        }
      />

      <p className="mb-4 text-sm text-[var(--text-muted)]">
        {copy.keepHint.replace("{days}", String(keepDays))}
      </p>

      {error ? (
        <p className="mb-4 text-sm text-red-700 dark:text-red-400">{error}</p>
      ) : null}

      {loading ? (
        <p className="text-sm text-[var(--text-muted)]">{t.common.loading}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">{copy.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] text-xs uppercase tracking-wide text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">{copy.colWhen}</th>
                <th className="px-4 py-3 font-medium">{copy.colSql}</th>
                <th className="px-4 py-3 font-medium">{copy.colUploads}</th>
                <th className="px-4 py-3 font-medium">{copy.colTotal}</th>
                <th className="px-4 py-3 font-medium">{copy.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[var(--text)]">
                      {new Date(item.createdAt).toLocaleString(dateLocale)}
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
                      {item.id}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[var(--text)]">
                    {item.hasSql ? formatBytes(item.sqlBytes) : "—"}
                  </td>
                  <td className="px-4 py-3 text-[var(--text)]">
                    {item.hasUploads ? formatBytes(item.uploadsBytes) : copy.noUploads}
                  </td>
                  <td className="px-4 py-3 text-[var(--text)]">
                    {formatBytes(item.totalBytes)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {item.hasSql ? (
                        <a
                          href={`/api/admin/backups/${encodeURIComponent(item.id)}/download`}
                          className="inline-flex items-center justify-center rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3.5 py-2 text-sm font-medium text-[color:var(--text)] hover:bg-[color:var(--surface-muted)]"
                        >
                          {copy.downloadSql}
                        </a>
                      ) : null}
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => remove(item.id)}
                      >
                        {t.common.delete}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

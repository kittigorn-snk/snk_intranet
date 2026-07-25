"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { DOWNLOAD_ACCEPT, DOWNLOAD_CATEGORIES } from "@/lib/download-files";
import { formatBytes, formatDate } from "@/lib/validators";

export type DownloadItem = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  version: string | null;
  fileName: string;
  mimeType: string;
  size: number;
  sortOrder: number;
  createdAt: string;
};

export function DownloadsManager({
  items,
  isAdmin,
}: {
  items: DownloadItem[];
  isAdmin: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "software",
    version: "",
    sortOrder: "0",
  });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function categoryLabel(key: string) {
    const map = t.downloads.categories as Record<string, string>;
    return map[key] || key;
  }

  const filtered = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((item) => item.category === filter);
  }, [filter, items]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError(t.downloads.fileRequired);
      return;
    }

    setLoading(true);
    setError("");

    const body = new FormData();
    body.append("title", form.title);
    body.append("description", form.description);
    body.append("category", form.category);
    body.append("version", form.version);
    body.append("sortOrder", form.sortOrder);
    body.append("file", file);

    const res = await fetch("/api/downloads", { method: "POST", body });
    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || t.downloads.uploadFailed);
      return;
    }

    setOpen(false);
    setForm({
      title: "",
      description: "",
      category: "software",
      version: "",
      sortOrder: "0",
    });
    setFile(null);
    router.refresh();
  }

  async function onDelete(id: string) {
    if (!confirm(`${t.common.delete}?`)) return;
    const res = await fetch(`/api/downloads?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  function isImage(mime: string) {
    return mime.startsWith("image/");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.downloads.title}
        description={t.downloads.description}
        actions={
          isAdmin ? (
            <Button type="button" onClick={() => setOpen(true)}>
              {t.downloads.upload}
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`rounded-md px-3 py-1.5 text-sm ${
            filter === "all"
              ? "bg-[var(--brand-navy)] text-white"
              : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
          }`}
        >
          {t.downloads.allCategories}
        </button>
        {DOWNLOAD_CATEGORIES.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-md px-3 py-1.5 text-sm ${
              filter === key
                ? "bg-[var(--brand-navy)] text-white"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
            }`}
          >
            {categoryLabel(key)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t.downloads.emptyTitle}
          description={
            isAdmin ? t.downloads.emptyAdmin : t.downloads.emptyPublic
          }
        />
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          {filtered.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                {isImage(item.mimeType) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/downloads/${item.id}/download?inline=1`}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded border border-[var(--border)] object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded border border-[var(--border)] bg-[var(--bg)] text-xs font-semibold uppercase text-[var(--text-muted)]">
                    {item.fileName.split(".").pop() || "file"}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-[var(--text)]">{item.title}</p>
                    <span className="rounded bg-[var(--brand-navy)]/10 px-2 py-0.5 text-xs font-medium text-[var(--brand-navy)] dark:bg-[var(--brand-accent)]/20 dark:text-[var(--brand-accent)]">
                      {categoryLabel(item.category)}
                    </span>
                    {item.version ? (
                      <span className="text-xs text-[var(--text-muted)]">
                        v{item.version}
                      </span>
                    ) : null}
                  </div>
                  {item.description ? (
                    <p className="mt-1 text-sm text-[var(--text-muted)]">
                      {item.description}
                    </p>
                  ) : null}
                  <p className="mt-2 text-xs text-[var(--text-muted)]">
                    {item.fileName} · {formatBytes(item.size)} ·{" "}
                    {formatDate(item.createdAt)}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <a href={`/api/downloads/${item.id}/download`}>
                  <Button type="button" variant="secondary">
                    {t.common.download}
                  </Button>
                </a>
                {isAdmin ? (
                  <Button
                    type="button"
                    variant="danger"
                    onClick={() => onDelete(item.id)}
                  >
                    {t.common.delete}
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={open} title={t.downloads.upload} onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="dl-title">{t.common.title}</Label>
            <Input
              id="dl-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="dl-description">{t.common.description}</Label>
            <Textarea
              id="dl-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="dl-category">{t.common.category}</Label>
              <select
                id="dl-category"
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {DOWNLOAD_CATEGORIES.map((key) => (
                  <option key={key} value={key}>
                    {categoryLabel(key)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="dl-version">{t.downloads.version}</Label>
              <Input
                id="dl-version"
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                placeholder={t.downloads.versionHint}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="dl-order">{t.common.sortOrder}</Label>
            <Input
              id="dl-order"
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="dl-file">{t.downloads.file}</Label>
            <Input
              id="dl-file"
              type="file"
              accept={DOWNLOAD_ACCEPT}
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
            />
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t.downloads.fileHint}
            </p>
          </div>
          {error ? (
            <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? t.common.uploading : t.common.upload}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

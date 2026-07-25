"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatBytes, formatDate } from "@/lib/validators";

export type DocumentItem = {
  id: string;
  title: string;
  description: string | null;
  fileName: string;
  size: number;
  createdAt: string;
};

export function DocumentsManager({
  documents,
  isAdmin,
}: {
  documents: DocumentItem[];
  isAdmin: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError(t.documents.pdfFile);
      return;
    }

    setLoading(true);
    setError("");

    const form = new FormData();
    form.append("title", title);
    form.append("description", description);
    form.append("file", file);

    const res = await fetch("/api/documents", { method: "POST", body: form });
    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Upload failed");
      return;
    }

    setOpen(false);
    setTitle("");
    setDescription("");
    setFile(null);
    router.refresh();
  }

  async function onDelete(id: string) {
    if (!confirm(`${t.common.delete}?`)) return;
    const res = await fetch(`/api/documents?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  return (
    <div>
      <PageHeader
        title={t.documents.title}
        description={t.documents.description}
        actions={
          isAdmin ? (
            <Button type="button" onClick={() => setOpen(true)}>
              {t.documents.upload}
            </Button>
          ) : null
        }
      />

      {documents.length === 0 ? (
        <EmptyState
          title={t.documents.emptyTitle}
          description={isAdmin ? t.documents.emptyAdmin : t.documents.emptyPublic}
        />
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium text-[var(--text)]">{doc.title}</p>
                {doc.description ? (
                  <p className="mt-1 text-sm text-[var(--text-muted)]">{doc.description}</p>
                ) : null}
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  {doc.fileName} · {formatBytes(doc.size)} · {formatDate(doc.createdAt)}
                </p>
              </div>
              <div className="flex gap-2">
                <a href={`/api/documents/${doc.id}/download`}>
                  <Button type="button" variant="secondary">
                    {t.common.download}
                  </Button>
                </a>
                {isAdmin ? (
                  <Button type="button" variant="danger" onClick={() => onDelete(doc.id)}>
                    {t.common.delete}
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={open} title={t.documents.upload} onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="doc-title">{t.common.title}</Label>
            <Input
              id="doc-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="doc-description">{t.common.description}</Label>
            <Textarea
              id="doc-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="doc-file">{t.documents.pdfFile}</Label>
            <Input
              id="doc-file"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
            />
          </div>
          {error ? <p className="text-sm text-red-700 dark:text-red-400">{error}</p> : null}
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

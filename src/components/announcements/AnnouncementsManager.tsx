"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/validators";

export type AnnouncementItem = {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
  isPinned: boolean;
};

const emptyForm = {
  title: "",
  body: "",
  isPinned: false,
};

export function AnnouncementsManager({
  announcements,
  isAdmin,
}: {
  announcements: AnnouncementItem[];
  isAdmin: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AnnouncementItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setOpen(true);
  }

  function openEdit(item: AnnouncementItem) {
    setEditing(item);
    setForm({
      title: item.title,
      body: item.body,
      isPinned: item.isPinned,
    });
    setError("");
    setOpen(true);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch("/api/announcements", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editing?.id,
        title: form.title,
        body: form.body,
        isPinned: form.isPinned,
      }),
    });

    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Save failed");
      return;
    }

    setOpen(false);
    router.refresh();
  }

  async function onDelete(id: string) {
    if (!confirm(`${t.common.delete}?`)) return;
    const res = await fetch(`/api/announcements?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  return (
    <div>
      <PageHeader
        title={t.announcements.title}
        description={t.announcements.description}
        actions={
          isAdmin ? (
            <Button type="button" onClick={openCreate}>
              {t.announcements.new}
            </Button>
          ) : null
        }
      />

      {announcements.length === 0 ? (
        <EmptyState
          title={t.announcements.emptyTitle}
          description={
            isAdmin ? t.announcements.emptyAdmin : t.announcements.emptyPublic
          }
        />
      ) : (
        <div className="space-y-4">
          {announcements.map((item) => (
            <article
              key={item.id}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">
                      {item.title}
                    </h2>
                    {item.isPinned ? (
                      <span className="rounded bg-[var(--brand-navy)] px-2 py-0.5 text-xs font-medium text-white dark:bg-[var(--brand-accent)] dark:text-[var(--brand-navy)]">
                        {t.home.pinned}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {formatDate(item.publishedAt)}
                  </p>
                </div>
                {isAdmin ? (
                  <div className="flex gap-2">
                    <Button type="button" variant="secondary" onClick={() => openEdit(item)}>
                      {t.common.edit}
                    </Button>
                    <Button type="button" variant="danger" onClick={() => onDelete(item.id)}>
                      {t.common.delete}
                    </Button>
                  </div>
                ) : null}
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text)]">
                {item.body}
              </p>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={open}
        title={editing ? t.announcements.edit : t.announcements.new}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="ann-title">{t.common.title}</Label>
            <Input
              id="ann-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="ann-body">{t.common.body}</Label>
            <Textarea
              id="ann-body"
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              required
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--text)]">
            <input
              type="checkbox"
              checked={form.isPinned}
              onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
            />
            {t.common.pinToTop}
          </label>
          {error ? <p className="text-sm text-red-700 dark:text-red-400">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? t.common.saving : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { toDateTimeLocalValue } from "@/lib/popup-utils";
import { formatDate } from "@/lib/validators";

export type PopupItem = {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  imageStored: string | null;
  linkUrl: string | null;
  linkLabel: string | null;
  isActive: boolean;
  showOnce: boolean;
  startAt: string | null;
  endAt: string | null;
  sortOrder: number;
  createdAt: string;
};

const emptyForm = {
  title: "",
  body: "",
  imageUrl: "",
  linkUrl: "",
  linkLabel: "",
  isActive: true,
  showOnce: true,
  startAt: "",
  endAt: "",
  sortOrder: "0",
};

function previewSrc(item: PopupItem) {
  if (item.imageStored) return `/api/popups/${item.id}/image`;
  return item.imageUrl;
}

export function PopupsManager({ items }: { items: PopupItem[] }) {
  const { t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PopupItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [clearImage, setClearImage] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setImageFile(null);
    setClearImage(false);
    setError("");
    setOpen(true);
  }

  function openEdit(item: PopupItem) {
    setEditing(item);
    setForm({
      title: item.title,
      body: item.body,
      imageUrl: item.imageUrl || "",
      linkUrl: item.linkUrl || "",
      linkLabel: item.linkLabel || "",
      isActive: item.isActive,
      showOnce: item.showOnce,
      startAt: toDateTimeLocalValue(item.startAt),
      endAt: toDateTimeLocalValue(item.endAt),
      sortOrder: String(item.sortOrder),
    });
    setImageFile(null);
    setClearImage(false);
    setError("");
    setOpen(true);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const body = new FormData();
    if (editing) body.append("id", editing.id);
    body.append("title", form.title);
    body.append("body", form.body);
    body.append("imageUrl", form.imageUrl);
    body.append("linkUrl", form.linkUrl);
    body.append("linkLabel", form.linkLabel);
    body.append("isActive", String(form.isActive));
    body.append("showOnce", String(form.showOnce));
    body.append("startAt", form.startAt);
    body.append("endAt", form.endAt);
    body.append("sortOrder", form.sortOrder);
    body.append("clearImage", String(clearImage));
    if (imageFile) body.append("image", imageFile);

    const res = await fetch("/api/popups", {
      method: editing ? "PUT" : "POST",
      body,
    });

    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || t.popups.saveFailed);
      return;
    }

    setOpen(false);
    router.refresh();
  }

  async function onDelete(id: string) {
    if (!confirm(`${t.common.delete}?`)) return;
    const res = await fetch(`/api/popups?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  async function toggleActive(item: PopupItem) {
    const body = new FormData();
    body.append("id", item.id);
    body.append("title", item.title);
    body.append("body", item.body);
    body.append("imageUrl", item.imageUrl || "");
    body.append("linkUrl", item.linkUrl || "");
    body.append("linkLabel", item.linkLabel || "");
    body.append("isActive", String(!item.isActive));
    body.append("showOnce", String(item.showOnce));
    body.append("startAt", toDateTimeLocalValue(item.startAt));
    body.append("endAt", toDateTimeLocalValue(item.endAt));
    body.append("sortOrder", String(item.sortOrder));
    body.append("clearImage", "false");
    const res = await fetch("/api/popups", { method: "PUT", body });
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.popups.title}
        description={t.popups.description}
        actions={
          <Button type="button" onClick={openCreate}>
            {t.popups.add}
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState title={t.popups.emptyTitle} description={t.popups.emptyDesc} />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const preview = previewSrc(item);
            return (
              <li
                key={item.id}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="flex min-w-0 gap-3">
                    {preview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={preview}
                        alt=""
                        className="h-16 w-16 shrink-0 rounded border border-[var(--border)] object-cover"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-semibold text-[var(--text)]">
                          {item.title}
                        </h2>
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${
                            item.isActive
                              ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100"
                              : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          }`}
                        >
                          {item.isActive ? t.popups.active : t.popups.inactive}
                        </span>
                        {item.showOnce ? (
                          <span className="text-xs text-[var(--text-muted)]">
                            {t.popups.showOnce}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-[var(--text-muted)]">
                        {item.body}
                      </p>
                      <p className="mt-2 text-xs text-[var(--text-muted)]">
                        {t.common.created}: {formatDate(item.createdAt)}
                        {item.startAt || item.endAt
                          ? ` · ${t.popups.schedule}: ${
                              item.startAt ? formatDate(item.startAt) : "—"
                            } → ${item.endAt ? formatDate(item.endAt) : "—"}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => toggleActive(item)}
                    >
                      {item.isActive ? t.popups.deactivate : t.popups.activate}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => openEdit(item)}
                    >
                      {t.common.edit}
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => onDelete(item.id)}
                    >
                      {t.common.delete}
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={open}
        title={editing ? t.popups.edit : t.popups.add}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="popup-title">{t.common.title}</Label>
            <Input
              id="popup-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="popup-body">{t.common.body}</Label>
            <Textarea
              id="popup-body"
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="popup-image-file">{t.popups.imageFile}</Label>
            <Input
              id="popup-image-file"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif"
              onChange={(e) => {
                setImageFile(e.target.files?.[0] || null);
                setClearImage(false);
              }}
            />
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t.popups.imageHint}
            </p>
          </div>
          <div>
            <Label htmlFor="popup-image-url">{t.popups.imageUrl}</Label>
            <Input
              id="popup-image-url"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              placeholder="https://"
            />
          </div>
          {editing && (editing.imageStored || editing.imageUrl) ? (
            <label className="flex items-center gap-2 text-sm text-[var(--text)]">
              <input
                type="checkbox"
                checked={clearImage}
                onChange={(e) => setClearImage(e.target.checked)}
              />
              {t.popups.clearImage}
            </label>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="popup-link">{t.popups.linkUrl}</Label>
              <Input
                id="popup-link"
                value={form.linkUrl}
                onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
                placeholder="/announcements"
              />
            </div>
            <div>
              <Label htmlFor="popup-link-label">{t.popups.linkLabel}</Label>
              <Input
                id="popup-link-label"
                value={form.linkLabel}
                onChange={(e) => setForm({ ...form, linkLabel: e.target.value })}
                placeholder={t.popups.openLink}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="popup-start">{t.popups.startAt}</Label>
              <Input
                id="popup-start"
                type="datetime-local"
                value={form.startAt}
                onChange={(e) => setForm({ ...form, startAt: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="popup-end">{t.popups.endAt}</Label>
              <Input
                id="popup-end"
                type="datetime-local"
                value={form.endAt}
                onChange={(e) => setForm({ ...form, endAt: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="popup-order">{t.common.sortOrder}</Label>
            <Input
              id="popup-order"
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--text)]">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            {t.popups.active}
          </label>
          <label className="flex items-center gap-2 text-sm text-[var(--text)]">
            <input
              type="checkbox"
              checked={form.showOnce}
              onChange={(e) => setForm({ ...form, showOnce: e.target.checked })}
            />
            {t.popups.showOnceHint}
          </label>
          {error ? (
            <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
          ) : null}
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

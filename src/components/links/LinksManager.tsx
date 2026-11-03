"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";

export type LinkItem = {
  id: string;
  title: string;
  url: string;
  category: string;
  description: string | null;
  sortOrder: number;
};

const emptyForm = {
  title: "",
  url: "",
  category: "",
  description: "",
  sortOrder: "0",
};

export function LinksManager({
  links,
  isAdmin,
}: {
  links: LinkItem[];
  isAdmin: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LinkItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const grouped = useMemo(() => {
    const map = new Map<string, LinkItem[]>();
    for (const link of links) {
      const list = map.get(link.category) || [];
      list.push(link);
      map.set(link.category, list);
    }
    return Array.from(map.entries());
  }, [links]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setOpen(true);
  }

  function openEdit(link: LinkItem) {
    setEditing(link);
    setForm({
      title: link.title,
      url: link.url,
      category: link.category,
      description: link.description || "",
      sortOrder: String(link.sortOrder),
    });
    setError("");
    setOpen(true);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const payload = {
      id: editing?.id,
      title: form.title,
      url: form.url,
      category: form.category,
      description: form.description,
      sortOrder: Number(form.sortOrder) || 0,
    };

    const res = await fetch("/api/links", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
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
    const res = await fetch(`/api/links?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  async function moveLink(id: string, direction: "up" | "down") {
    setLoading(true);
    const res = await fetch("/api/links/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, direction }),
    });
    setLoading(false);
    if (res.ok) router.refresh();
  }

  return (
    <div>
      <PageHeader
        title={t.links.title}
        description={t.links.description}
        actions={
          isAdmin ? (
            <Button type="button" onClick={openCreate}>
              {t.links.add}
            </Button>
          ) : null
        }
      />

      {grouped.length === 0 ? (
        <EmptyState
          title={t.links.emptyTitle}
          description={isAdmin ? t.links.emptyAdmin : t.links.emptyPublic}
        />
      ) : (
        <div className="space-y-8">
          {grouped.map(([category, items]) => (
            <section key={category}>
              <h2 className="mb-3 font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">
                {category}
              </h2>
              <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                {items.map((link, index) => (
                  <li
                    key={link.id}
                    className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[var(--brand-navy)] underline-offset-2 hover:underline dark:text-[var(--brand-accent)]"
                      >
                        {link.title}
                      </a>
                      {link.description ? (
                        <p className="mt-1 text-sm text-[var(--text-muted)]">
                          {link.description}
                        </p>
                      ) : null}
                      <p className="mt-1 break-all font-mono text-xs text-[var(--text-muted)]">
                        {link.url}
                      </p>
                    </div>
                    {isAdmin ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={loading || index === 0}
                          aria-label={t.links.moveUp}
                          onClick={() => moveLink(link.id, "up")}
                        >
                          ↑
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={loading || index === items.length - 1}
                          aria-label={t.links.moveDown}
                          onClick={() => moveLink(link.id, "down")}
                        >
                          ↓
                        </Button>
                        <Button type="button" variant="secondary" onClick={() => openEdit(link)}>
                          {t.common.edit}
                        </Button>
                        <Button type="button" variant="danger" onClick={() => onDelete(link.id)}>
                          {t.common.delete}
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Modal
        open={open}
        title={editing ? t.links.edit : t.links.add}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="title">{t.common.title}</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="url">URL</Label>
            <Input
              id="url"
              type="url"
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="category">{t.common.category}</Label>
            <Input
              id="category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="sortOrder">{t.common.sortOrder}</Label>
            <Input
              id="sortOrder"
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="description">{t.common.description}</Label>
            <Textarea
              id="description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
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

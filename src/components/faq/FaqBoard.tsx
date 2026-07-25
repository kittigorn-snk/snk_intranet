"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
  category: string;
  keywords: string | null;
  sortOrder: number;
  isPublished: boolean;
};

const emptyForm = {
  question: "",
  answer: "",
  category: "general",
  keywords: "",
  sortOrder: 0,
  isPublished: true,
};

export function FaqBoard({
  items,
  isAdmin,
}: {
  items: FaqItem[];
  isAdmin: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<FaqItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const hay = `${item.question} ${item.answer} ${item.category} ${item.keywords || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, query]);

  function categoryLabel(key: string) {
    const map = t.faq.categories as Record<string, string>;
    return map[key] || key;
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setOpen(true);
  }

  function openEdit(item: FaqItem) {
    setEditing(item);
    setForm({
      question: item.question,
      answer: item.answer,
      category: item.category,
      keywords: item.keywords || "",
      sortOrder: item.sortOrder,
      isPublished: item.isPublished,
    });
    setError("");
    setOpen(true);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch("/api/faq", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editing?.id,
        ...form,
        sortOrder: Number(form.sortOrder) || 0,
      }),
    });

    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || t.faq.saveFailed);
      return;
    }

    setOpen(false);
    router.refresh();
  }

  async function onDelete(id: string) {
    if (!confirm(`${t.common.delete}?`)) return;
    const res = await fetch(`/api/faq?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.faq.title}
        description={t.faq.description}
        actions={
          isAdmin ? (
            <Button type="button" onClick={openCreate}>
              {t.faq.add}
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.faq.searchPlaceholder}
          className="max-w-md"
        />
        <a
          href="/chat"
          className="text-sm font-medium text-[var(--brand-navy)] hover:underline dark:text-[var(--brand-accent)]"
        >
          {t.faq.openChat}
        </a>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t.faq.emptyTitle}
          description={isAdmin ? t.faq.emptyAdmin : t.faq.emptyPublic}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <details
              key={item.id}
              className="group rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-4 open:shadow-sm"
            >
              <summary className="cursor-pointer list-none">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-[var(--text)]">{item.question}</h2>
                      <span className="rounded bg-[var(--brand-navy)]/10 px-2 py-0.5 text-xs font-medium text-[var(--brand-navy)] dark:bg-[var(--brand-accent)]/20 dark:text-[var(--brand-accent)]">
                        {categoryLabel(item.category)}
                      </span>
                      {isAdmin && !item.isPublished ? (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
                          {t.faq.unpublished}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {isAdmin ? (
                    <div className="flex gap-2" onClick={(e) => e.preventDefault()}>
                      <Button type="button" variant="secondary" onClick={() => openEdit(item)}>
                        {t.common.edit}
                      </Button>
                      <Button type="button" variant="danger" onClick={() => onDelete(item.id)}>
                        {t.common.delete}
                      </Button>
                    </div>
                  ) : null}
                </div>
              </summary>
              <p className="mt-3 whitespace-pre-wrap border-t border-[var(--border)] pt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      )}

      <Modal
        open={open}
        title={editing ? t.faq.edit : t.faq.add}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="faq-q">{t.faq.question}</Label>
            <Input
              id="faq-q"
              value={form.question}
              onChange={(e) => setForm({ ...form, question: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="faq-a">{t.faq.answer}</Label>
            <Textarea
              id="faq-a"
              value={form.answer}
              onChange={(e) => setForm({ ...form, answer: e.target.value })}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="faq-cat">{t.common.category}</Label>
              <select
                id="faq-cat"
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {Object.keys(t.faq.categories).map((key) => (
                  <option key={key} value={key}>
                    {categoryLabel(key)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="faq-order">{t.common.sortOrder}</Label>
              <Input
                id="faq-order"
                type="number"
                min={0}
                value={form.sortOrder}
                onChange={(e) =>
                  setForm({ ...form, sortOrder: Number(e.target.value) || 0 })
                }
              />
            </div>
          </div>
          <div>
            <Label htmlFor="faq-kw">{t.faq.keywords}</Label>
            <Input
              id="faq-kw"
              value={form.keywords}
              onChange={(e) => setForm({ ...form, keywords: e.target.value })}
              placeholder={t.faq.keywordsHint}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--text)]">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
            />
            {t.faq.publish}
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

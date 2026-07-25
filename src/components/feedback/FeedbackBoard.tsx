"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/validators";

export type FeedbackItem = {
  id: string;
  name: string;
  department: string | null;
  contact: string | null;
  category: string;
  message: string;
  status: string;
  adminNote: string | null;
  createdAt: string;
};

const CATEGORIES = ["improvement", "request", "bug", "other"] as const;
const STATUSES = ["new", "reviewed", "planned", "done"] as const;

export function FeedbackBoard({
  items,
  isAdmin,
}: {
  items: FeedbackItem[];
  isAdmin: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    department: "",
    contact: "",
    category: "improvement",
    message: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  function categoryLabel(key: string) {
    const map = t.feedback.categories as Record<string, string>;
    return map[key] || key;
  }

  function statusLabel(key: string) {
    const map = t.feedback.statuses as Record<string, string>;
    return map[key] || key;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || t.feedback.submitFailed);
      return;
    }

    setForm({
      name: "",
      department: "",
      contact: "",
      category: "improvement",
      message: "",
    });
    setSuccess(t.feedback.submitSuccess);
    if (isAdmin) router.refresh();
  }

  async function updateStatus(id: string, status: string) {
    const res = await fetch("/api/feedback", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) router.refresh();
  }

  async function saveNote(id: string, adminNote: string) {
    const res = await fetch("/api/feedback", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, adminNote }),
    });
    if (res.ok) router.refresh();
  }

  async function onDelete(id: string) {
    if (!confirm(`${t.common.delete}?`)) return;
    const res = await fetch(`/api/feedback?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-10">
      <PageHeader title={t.feedback.title} description={t.feedback.description} />

      <section className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] p-5 md:p-6">
        <h2 className="mb-4 font-[family-name:var(--font-display)] text-lg font-semibold text-[color:var(--text)]">
          {t.feedback.formTitle}
        </h2>
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="fb-name">{t.feedback.name}</Label>
            <Input
              id="fb-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              maxLength={100}
            />
          </div>
          <div>
            <Label htmlFor="fb-department">{t.feedback.department}</Label>
            <Input
              id="fb-department"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              maxLength={100}
            />
          </div>
          <div>
            <Label htmlFor="fb-contact">{t.feedback.contact}</Label>
            <Input
              id="fb-contact"
              value={form.contact}
              onChange={(e) => setForm({ ...form, contact: e.target.value })}
              maxLength={150}
              placeholder={t.feedback.contactHint}
            />
          </div>
          <div>
            <Label htmlFor="fb-category">{t.feedback.category}</Label>
            <select
              id="fb-category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm text-[color:var(--text)] outline-none ring-[color:var(--brand-navy)] focus:ring-2"
              required
            >
              {CATEGORIES.map((key) => (
                <option key={key} value={key}>
                  {categoryLabel(key)}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="fb-message">{t.feedback.message}</Label>
            <Textarea
              id="fb-message"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              required
              maxLength={5000}
              className="min-h-36"
              placeholder={t.feedback.messageHint}
            />
          </div>
          {error ? (
            <p className="md:col-span-2 text-sm text-red-700 dark:text-red-400">{error}</p>
          ) : null}
          {success ? (
            <p className="md:col-span-2 text-sm text-green-700 dark:text-green-400">
              {success}
            </p>
          ) : null}
          <div className="md:col-span-2">
            <Button type="submit" disabled={loading}>
              {loading ? t.feedback.submitting : t.feedback.submit}
            </Button>
          </div>
        </form>
      </section>

      {isAdmin ? (
        <section>
          <h2 className="mb-4 font-[family-name:var(--font-display)] text-lg font-semibold text-[color:var(--text)]">
            {t.feedback.inboxTitle}
          </h2>
          {items.length === 0 ? (
            <EmptyState
              title={t.feedback.emptyTitle}
              description={t.feedback.emptyDesc}
            />
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] px-5 py-4"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-[color:var(--text)]">
                          {item.name}
                        </h3>
                        <span className="rounded bg-[color:var(--surface-muted)] px-2 py-0.5 text-xs text-[color:var(--text)]">
                          {categoryLabel(item.category)}
                        </span>
                        <span className="rounded bg-[color:var(--brand-navy)] px-2 py-0.5 text-xs text-white dark:bg-[color:var(--brand-accent)] dark:text-[color:var(--brand-navy)]">
                          {statusLabel(item.status)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[color:var(--text-muted)]">
                        {formatDate(item.createdAt)}
                        {item.department ? ` · ${item.department}` : ""}
                        {item.contact ? ` · ${item.contact}` : ""}
                      </p>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[color:var(--text)]">
                        {item.message}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={item.status}
                        onChange={(e) => updateStatus(item.id, e.target.value)}
                        className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm text-[color:var(--text)]"
                        aria-label={t.feedback.status}
                      >
                        {STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {statusLabel(status)}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => onDelete(item.id)}
                      >
                        {t.common.delete}
                      </Button>
                    </div>
                  </div>
                  <div className="mt-4">
                    <Label htmlFor={`note-${item.id}`}>{t.feedback.adminNote}</Label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        id={`note-${item.id}`}
                        defaultValue={item.adminNote || ""}
                        placeholder={t.feedback.adminNoteHint}
                        onBlur={(e) => {
                          const next = e.target.value.trim();
                          const prev = (item.adminNote || "").trim();
                          if (next !== prev) saveNote(item.id, next);
                        }}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <p className="rounded-lg border border-dashed border-[color:var(--border)] bg-[color:var(--surface)] px-5 py-6 text-sm text-[color:var(--text-muted)]">
          {t.feedback.publicNote}
        </p>
      )}
    </div>
  );
}

"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/validators";

export type WifiRequestItem = {
  id: string;
  requesterName: string;
  department: string;
  contact: string;
  guestName: string | null;
  deviceType: string;
  deviceCount: number;
  purpose: string;
  startDate: string;
  endDate: string | null;
  status: string;
  adminNote: string | null;
  createdAt: string;
};

const DEVICE_TYPES = ["phone", "laptop", "tablet", "other"] as const;
const STATUSES = ["new", "approved", "rejected", "completed"] as const;

function toDateInputValue(iso: string) {
  return iso.slice(0, 10);
}

export function WifiRequestBoard({
  items,
  isAdmin,
}: {
  items: WifiRequestItem[];
  isAdmin: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    requesterName: "",
    department: "",
    contact: "",
    guestName: "",
    deviceType: "phone",
    deviceCount: "1",
    purpose: "",
    startDate: today,
    endDate: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  function deviceLabel(key: string) {
    const map = t.wifi.deviceTypes as Record<string, string>;
    return map[key] || key;
  }

  function statusLabel(key: string) {
    const map = t.wifi.statuses as Record<string, string>;
    return map[key] || key;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    const res = await fetch("/api/wifi-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        deviceCount: Number(form.deviceCount),
        endDate: form.endDate || null,
      }),
    });

    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || t.wifi.submitFailed);
      return;
    }

    setForm({
      requesterName: "",
      department: "",
      contact: "",
      guestName: "",
      deviceType: "phone",
      deviceCount: "1",
      purpose: "",
      startDate: today,
      endDate: "",
    });
    setSuccess(t.wifi.submitSuccess);
    if (isAdmin) router.refresh();
  }

  async function updateStatus(id: string, status: string) {
    const res = await fetch("/api/wifi-requests", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) router.refresh();
  }

  async function saveNote(id: string, adminNote: string) {
    const res = await fetch("/api/wifi-requests", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, adminNote }),
    });
    if (res.ok) router.refresh();
  }

  async function onDelete(id: string) {
    if (!confirm(`${t.common.delete}?`)) return;
    const res = await fetch(`/api/wifi-requests?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-10">
      <PageHeader title={t.wifi.title} description={t.wifi.description} />

      <section className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] p-5 md:p-6">
        <h2 className="mb-4 font-[family-name:var(--font-display)] text-lg font-semibold text-[color:var(--text)]">
          {t.wifi.formTitle}
        </h2>
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="wifi-name">{t.wifi.requesterName}</Label>
            <Input
              id="wifi-name"
              value={form.requesterName}
              onChange={(e) => setForm({ ...form, requesterName: e.target.value })}
              required
              maxLength={100}
            />
          </div>
          <div>
            <Label htmlFor="wifi-department">{t.wifi.department}</Label>
            <Input
              id="wifi-department"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              required
              maxLength={100}
            />
          </div>
          <div>
            <Label htmlFor="wifi-contact">{t.wifi.contact}</Label>
            <Input
              id="wifi-contact"
              value={form.contact}
              onChange={(e) => setForm({ ...form, contact: e.target.value })}
              required
              maxLength={150}
              placeholder={t.wifi.contactHint}
            />
          </div>
          <div>
            <Label htmlFor="wifi-guest">{t.wifi.guestName}</Label>
            <Input
              id="wifi-guest"
              value={form.guestName}
              onChange={(e) => setForm({ ...form, guestName: e.target.value })}
              maxLength={150}
              placeholder={t.wifi.guestHint}
            />
          </div>
          <div>
            <Label htmlFor="wifi-device">{t.wifi.deviceType}</Label>
            <select
              id="wifi-device"
              value={form.deviceType}
              onChange={(e) => setForm({ ...form, deviceType: e.target.value })}
              className="w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm text-[color:var(--text)] outline-none ring-[color:var(--brand-navy)] focus:ring-2"
              required
            >
              {DEVICE_TYPES.map((key) => (
                <option key={key} value={key}>
                  {deviceLabel(key)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="wifi-count">{t.wifi.deviceCount}</Label>
            <Input
              id="wifi-count"
              type="number"
              min={1}
              max={20}
              value={form.deviceCount}
              onChange={(e) => setForm({ ...form, deviceCount: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="wifi-start">{t.wifi.startDate}</Label>
            <Input
              id="wifi-start"
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="wifi-end">{t.wifi.endDate}</Label>
            <Input
              id="wifi-end"
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="wifi-purpose">{t.wifi.purpose}</Label>
            <Textarea
              id="wifi-purpose"
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              required
              maxLength={3000}
              className="min-h-28"
              placeholder={t.wifi.purposeHint}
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
              {loading ? t.wifi.submitting : t.wifi.submit}
            </Button>
          </div>
        </form>
      </section>

      {isAdmin ? (
        <section>
          <h2 className="mb-4 font-[family-name:var(--font-display)] text-lg font-semibold text-[color:var(--text)]">
            {t.wifi.inboxTitle}
          </h2>
          {items.length === 0 ? (
            <EmptyState title={t.wifi.emptyTitle} description={t.wifi.emptyDesc} />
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
                          {item.requesterName}
                        </h3>
                        <span className="rounded bg-[color:var(--surface-muted)] px-2 py-0.5 text-xs text-[color:var(--text)]">
                          {deviceLabel(item.deviceType)} × {item.deviceCount}
                        </span>
                        <span className="rounded bg-[color:var(--brand-navy)] px-2 py-0.5 text-xs text-white dark:bg-[color:var(--brand-accent)] dark:text-[color:var(--brand-navy)]">
                          {statusLabel(item.status)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[color:var(--text-muted)]">
                        {t.common.created} {formatDate(item.createdAt)} · {item.department} ·{" "}
                        {item.contact}
                      </p>
                      {item.guestName ? (
                        <p className="mt-1 text-sm text-[color:var(--text-muted)]">
                          {t.wifi.guestName}: {item.guestName}
                        </p>
                      ) : null}
                      <p className="mt-2 text-sm text-[color:var(--text-muted)]">
                        {t.wifi.startDate}: {toDateInputValue(item.startDate)}
                        {item.endDate
                          ? ` · ${t.wifi.endDate}: ${toDateInputValue(item.endDate)}`
                          : ""}
                      </p>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[color:var(--text)]">
                        {item.purpose}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={item.status}
                        onChange={(e) => updateStatus(item.id, e.target.value)}
                        className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm text-[color:var(--text)]"
                        aria-label={t.wifi.status}
                      >
                        {STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {statusLabel(status)}
                          </option>
                        ))}
                      </select>
                      <Button type="button" variant="danger" onClick={() => onDelete(item.id)}>
                        {t.common.delete}
                      </Button>
                    </div>
                  </div>
                  <div className="mt-4">
                    <Label htmlFor={`wifi-note-${item.id}`}>{t.wifi.adminNote}</Label>
                    <Input
                      id={`wifi-note-${item.id}`}
                      defaultValue={item.adminNote || ""}
                      placeholder={t.wifi.adminNoteHint}
                      onBlur={(e) => {
                        const next = e.target.value.trim();
                        const prev = (item.adminNote || "").trim();
                        if (next !== prev) saveNote(item.id, next);
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <p className="rounded-lg border border-dashed border-[color:var(--border)] bg-[color:var(--surface)] px-5 py-6 text-sm text-[color:var(--text-muted)]">
          {t.wifi.publicNote}
        </p>
      )}
    </div>
  );
}

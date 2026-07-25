"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/validators";

export type CctvRequestItem = {
  id: string;
  requesterName: string;
  employeeId: string | null;
  department: string;
  position: string;
  contact: string;
  supervisorName: string | null;
  accessType: string;
  cameraZone: string;
  purpose: string;
  incidentRef: string | null;
  startAt: string;
  endAt: string;
  policyAccepted: boolean;
  status: string;
  adminNote: string | null;
  createdAt: string;
};

const ACCESS_TYPES = ["live", "playback", "both"] as const;
const STATUSES = ["new", "reviewing", "approved", "rejected", "completed"] as const;

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultRange() {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  const end = new Date(start);
  end.setHours(end.getHours() + 1);
  return {
    startAt: toLocalInput(start.toISOString()),
    endAt: toLocalInput(end.toISOString()),
  };
}

export function CctvRequestBoard({
  items,
  isAdmin,
}: {
  items: CctvRequestItem[];
  isAdmin: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const initial = defaultRange();
  const [form, setForm] = useState({
    requesterName: "",
    employeeId: "",
    department: "",
    position: "",
    contact: "",
    supervisorName: "",
    accessType: "playback",
    cameraZone: "",
    purpose: "",
    incidentRef: "",
    startAt: initial.startAt,
    endAt: initial.endAt,
    policyAccepted: false,
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  function accessLabel(key: string) {
    const map = t.cctv.accessTypes as Record<string, string>;
    return map[key] || key;
  }

  function statusLabel(key: string) {
    const map = t.cctv.statuses as Record<string, string>;
    return map[key] || key;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    const res = await fetch("/api/cctv-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || t.cctv.submitFailed);
      return;
    }

    const range = defaultRange();
    setForm({
      requesterName: "",
      employeeId: "",
      department: "",
      position: "",
      contact: "",
      supervisorName: "",
      accessType: "playback",
      cameraZone: "",
      purpose: "",
      incidentRef: "",
      startAt: range.startAt,
      endAt: range.endAt,
      policyAccepted: false,
    });
    setSuccess(t.cctv.submitSuccess);
    if (isAdmin) router.refresh();
  }

  async function updateStatus(id: string, status: string) {
    const res = await fetch("/api/cctv-requests", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) router.refresh();
  }

  async function saveNote(id: string, adminNote: string) {
    const res = await fetch("/api/cctv-requests", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, adminNote }),
    });
    if (res.ok) router.refresh();
  }

  async function onDelete(id: string) {
    if (!confirm(`${t.common.delete}?`)) return;
    const res = await fetch(`/api/cctv-requests?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-10">
      <PageHeader title={t.cctv.title} description={t.cctv.description} />

      <section className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-muted)] px-5 py-4 text-sm text-[color:var(--text)]">
        <p className="font-semibold">{t.cctv.policyTitle}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[color:var(--text-muted)]">
          <li>{t.cctv.policy1}</li>
          <li>{t.cctv.policy2}</li>
          <li>{t.cctv.policy3}</li>
          <li>{t.cctv.policy4}</li>
        </ul>
      </section>

      <section className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] p-5 md:p-6">
        <h2 className="mb-4 font-[family-name:var(--font-display)] text-lg font-semibold text-[color:var(--text)]">
          {t.cctv.formTitle}
        </h2>
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="cctv-name">{t.cctv.requesterName}</Label>
            <Input
              id="cctv-name"
              value={form.requesterName}
              onChange={(e) => setForm({ ...form, requesterName: e.target.value })}
              required
              maxLength={100}
            />
          </div>
          <div>
            <Label htmlFor="cctv-emp">{t.cctv.employeeId}</Label>
            <Input
              id="cctv-emp"
              value={form.employeeId}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
              maxLength={50}
            />
          </div>
          <div>
            <Label htmlFor="cctv-dept">{t.cctv.department}</Label>
            <Input
              id="cctv-dept"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              required
              maxLength={100}
            />
          </div>
          <div>
            <Label htmlFor="cctv-position">{t.cctv.position}</Label>
            <Input
              id="cctv-position"
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
              required
              maxLength={100}
            />
          </div>
          <div>
            <Label htmlFor="cctv-contact">{t.cctv.contact}</Label>
            <Input
              id="cctv-contact"
              value={form.contact}
              onChange={(e) => setForm({ ...form, contact: e.target.value })}
              required
              maxLength={150}
              placeholder={t.cctv.contactHint}
            />
          </div>
          <div>
            <Label htmlFor="cctv-supervisor">{t.cctv.supervisorName}</Label>
            <Input
              id="cctv-supervisor"
              value={form.supervisorName}
              onChange={(e) => setForm({ ...form, supervisorName: e.target.value })}
              maxLength={100}
            />
          </div>
          <div>
            <Label htmlFor="cctv-access">{t.cctv.accessType}</Label>
            <select
              id="cctv-access"
              value={form.accessType}
              onChange={(e) => setForm({ ...form, accessType: e.target.value })}
              className="w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm text-[color:var(--text)] outline-none ring-[color:var(--brand-navy)] focus:ring-2"
              required
            >
              {ACCESS_TYPES.map((key) => (
                <option key={key} value={key}>
                  {accessLabel(key)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="cctv-zone">{t.cctv.cameraZone}</Label>
            <Input
              id="cctv-zone"
              value={form.cameraZone}
              onChange={(e) => setForm({ ...form, cameraZone: e.target.value })}
              required
              maxLength={200}
              placeholder={t.cctv.cameraZoneHint}
            />
          </div>
          <div>
            <Label htmlFor="cctv-start">{t.cctv.startAt}</Label>
            <Input
              id="cctv-start"
              type="datetime-local"
              value={form.startAt}
              onChange={(e) => setForm({ ...form, startAt: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="cctv-end">{t.cctv.endAt}</Label>
            <Input
              id="cctv-end"
              type="datetime-local"
              value={form.endAt}
              onChange={(e) => setForm({ ...form, endAt: e.target.value })}
              required
            />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="cctv-incident">{t.cctv.incidentRef}</Label>
            <Input
              id="cctv-incident"
              value={form.incidentRef}
              onChange={(e) => setForm({ ...form, incidentRef: e.target.value })}
              maxLength={100}
              placeholder={t.cctv.incidentHint}
            />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="cctv-purpose">{t.cctv.purpose}</Label>
            <Textarea
              id="cctv-purpose"
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              required
              maxLength={4000}
              className="min-h-28"
              placeholder={t.cctv.purposeHint}
            />
          </div>
          <label className="md:col-span-2 flex items-start gap-2 text-sm text-[color:var(--text)]">
            <input
              type="checkbox"
              className="mt-1"
              checked={form.policyAccepted}
              onChange={(e) =>
                setForm({ ...form, policyAccepted: e.target.checked })
              }
              required
            />
            <span>{t.cctv.policyAccept}</span>
          </label>
          {error ? (
            <p className="md:col-span-2 text-sm text-red-700 dark:text-red-400">{error}</p>
          ) : null}
          {success ? (
            <p className="md:col-span-2 text-sm text-green-700 dark:text-green-400">
              {success}
            </p>
          ) : null}
          <div className="md:col-span-2">
            <Button type="submit" disabled={loading || !form.policyAccepted}>
              {loading ? t.cctv.submitting : t.cctv.submit}
            </Button>
          </div>
        </form>
      </section>

      {isAdmin ? (
        <section>
          <h2 className="mb-4 font-[family-name:var(--font-display)] text-lg font-semibold text-[color:var(--text)]">
            {t.cctv.inboxTitle}
          </h2>
          {items.length === 0 ? (
            <EmptyState title={t.cctv.emptyTitle} description={t.cctv.emptyDesc} />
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
                          {accessLabel(item.accessType)}
                        </span>
                        <span className="rounded bg-[color:var(--brand-navy)] px-2 py-0.5 text-xs text-white dark:bg-[color:var(--brand-accent)] dark:text-[color:var(--brand-navy)]">
                          {statusLabel(item.status)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[color:var(--text-muted)]">
                        {t.common.created} {formatDate(item.createdAt)} · {item.department} ·{" "}
                        {item.position} · {item.contact}
                        {item.employeeId ? ` · ID: ${item.employeeId}` : ""}
                      </p>
                      {item.supervisorName ? (
                        <p className="mt-1 text-sm text-[color:var(--text-muted)]">
                          {t.cctv.supervisorName}: {item.supervisorName}
                        </p>
                      ) : null}
                      <p className="mt-2 text-sm text-[color:var(--text)]">
                        {t.cctv.cameraZone}: {item.cameraZone}
                      </p>
                      <p className="mt-1 text-sm text-[color:var(--text-muted)]">
                        {t.cctv.startAt}: {toLocalInput(item.startAt).replace("T", " ")} ·{" "}
                        {t.cctv.endAt}: {toLocalInput(item.endAt).replace("T", " ")}
                      </p>
                      {item.incidentRef ? (
                        <p className="mt-1 text-sm text-[color:var(--text-muted)]">
                          {t.cctv.incidentRef}: {item.incidentRef}
                        </p>
                      ) : null}
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[color:var(--text)]">
                        {item.purpose}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={item.status}
                        onChange={(e) => updateStatus(item.id, e.target.value)}
                        className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm text-[color:var(--text)]"
                        aria-label={t.cctv.status}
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
                    <Label htmlFor={`cctv-note-${item.id}`}>{t.cctv.adminNote}</Label>
                    <Input
                      id={`cctv-note-${item.id}`}
                      defaultValue={item.adminNote || ""}
                      placeholder={t.cctv.adminNoteHint}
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
          {t.cctv.publicNote}
        </p>
      )}
    </div>
  );
}

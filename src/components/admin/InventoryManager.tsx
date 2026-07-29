"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  downloadInventoryExcel,
  exportInventoryPdf,
} from "@/lib/inventory-export";
import {
  INVENTORY_CONFIG,
  type InventoryField,
  type InventoryFieldSection,
  type InventoryKind,
} from "@/lib/inventory";

type Row = Record<string, string | number | null | undefined>;

const SECTION_ORDER: InventoryFieldSection[] = ["basic", "registry", "risk"];

function emptyForm(kind: InventoryKind): Record<string, string> {
  const form: Record<string, string> = {};
  for (const field of INVENTORY_CONFIG[kind].fields) {
    if (field.defaultValue) {
      form[field.key] = field.defaultValue;
    } else if (field.key === "status") {
      form[field.key] = "active";
    } else {
      form[field.key] = "";
    }
  }
  return form;
}

function rowToForm(kind: InventoryKind, row: Row): Record<string, string> {
  const form: Record<string, string> = {};
  for (const field of INVENTORY_CONFIG[kind].fields) {
    const value = row[field.key];
    form[field.key] =
      value === null || value === undefined ? "" : String(value);
  }
  return form;
}

function groupFields(fields: InventoryField[]) {
  const hasSections = fields.some((f) => f.section);
  if (!hasSections) {
    return [{ section: null as InventoryFieldSection | null, fields }];
  }
  return SECTION_ORDER.map((section) => ({
    section,
    fields: fields.filter((f) => f.section === section),
  })).filter((g) => g.fields.length > 0);
}

export function InventoryManager({
  kind,
  items,
}: {
  kind: InventoryKind;
  items: Row[];
}) {
  const { t } = useLocale();
  const router = useRouter();
  const config = INVENTORY_CONFIG[kind];
  const copy = t.inventory[kind];
  const labels = t.inventory.fields;
  const sections = t.inventory.sections;

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState(() => emptyForm(kind));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const columns = useMemo(() => {
    const listed = config.fields.filter((f) => f.list);
    if (listed.length > 0) return listed;
    return config.fields.filter((f) => f.key !== "notes").slice(0, 5);
  }, [config.fields]);

  const fieldGroups = useMemo(
    () => groupFields(config.fields),
    [config.fields],
  );

  function openCreate() {
    setEditing(null);
    setForm(emptyForm(kind));
    setError("");
    setOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    setForm(rowToForm(kind, row));
    setError("");
    setOpen(true);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/inventory/${kind}`, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editing ? { id: editing.id, ...form } : form,
        ),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(data?.error || t.common.saveFailed);
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError(t.common.saveFailed);
    } finally {
      setLoading(false);
    }
  }

  async function onDelete(id: string) {
    if (!confirm(`${t.common.delete}?`)) return;
    const res = await fetch(`/api/inventory/${kind}?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      alert(t.common.saveFailed);
      return;
    }
    router.refresh();
  }

  function onExportExcel() {
    downloadInventoryExcel(
      kind,
      items,
      labels as unknown as Record<string, string>,
      copy.title,
    );
  }

  function onExportPdf() {
    const ok = exportInventoryPdf(
      kind,
      items,
      labels as unknown as Record<string, string>,
      copy.title,
    );
    if (!ok) alert(t.inventory.exportPopupBlocked);
  }

  function displayCell(field: InventoryField, value: unknown) {
    if (value === null || value === undefined || value === "") return "—";
    if (field.type === "select" && field.options) {
      const opt = field.options.find((o) => o.value === String(value));
      if (opt) {
        return labels[opt.labelKey as keyof typeof labels] || String(value);
      }
    }
    return String(value);
  }

  function renderField(field: InventoryField) {
    const label = labels[field.labelKey as keyof typeof labels];
    const id = `${kind}-${field.key}`;
    const control =
      field.type === "textarea" ? (
        <Textarea
          id={id}
          value={form[field.key] || ""}
          onChange={(e) =>
            setForm({ ...form, [field.key]: e.target.value })
          }
        />
      ) : field.type === "select" && field.options ? (
        <select
          id={id}
          className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
          value={form[field.key] || ""}
          onChange={(e) =>
            setForm({ ...form, [field.key]: e.target.value })
          }
          required={!!field.required}
        >
          <option value="">—</option>
          {field.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {labels[opt.labelKey as keyof typeof labels] || opt.value}
            </option>
          ))}
        </select>
      ) : (
        <Input
          id={id}
          type={
            field.type === "number"
              ? "number"
              : field.type === "date"
                ? "date"
                : "text"
          }
          value={form[field.key] || ""}
          onChange={(e) =>
            setForm({ ...form, [field.key]: e.target.value })
          }
          required={!!field.required}
          min={field.type === "number" ? 0 : undefined}
        />
      );

    return (
      <>
        <Label htmlFor={id}>{label}</Label>
        {control}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={items.length === 0}
              onClick={onExportExcel}
            >
              {t.inventory.exportExcel}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={items.length === 0}
              onClick={onExportPdf}
            >
              {t.inventory.exportPdf}
            </Button>
            <Button type="button" onClick={openCreate}>
              {copy.add}
            </Button>
          </>
        }
      />

      {items.length === 0 ? (
        <EmptyState title={copy.emptyTitle} description={copy.emptyDesc} />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} className="px-4 py-3 font-medium">
                    {labels[col.labelKey as keyof typeof labels]}
                  </th>
                ))}
                <th className="px-4 py-3 font-medium">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {items.map((row) => (
                <tr key={String(row.id)}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3 text-[var(--text)]">
                      {displayCell(col, row[col.key])}
                    </td>
                  ))}
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => openEdit(row)}
                      >
                        {t.common.edit}
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => onDelete(String(row.id))}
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

      <Modal
        open={open}
        title={editing ? copy.edit : copy.add}
        onClose={() => setOpen(false)}
        size={kind === "computers" ? "lg" : "md"}
      >
        <form onSubmit={onSubmit} className="space-y-5">
          {fieldGroups.map((group) => (
            <div key={group.section ?? "all"} className="space-y-3">
              {group.section ? (
                <div className="border-b border-[var(--border)] pb-2">
                  <h3 className="text-sm font-semibold text-[var(--text)]">
                    {sections[group.section]}
                  </h3>
                  {group.section === "risk" ? (
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {sections.riskHint}
                    </p>
                  ) : group.section === "registry" ? (
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {sections.registryHint}
                    </p>
                  ) : null}
                </div>
              ) : null}
              <div
                className={
                  kind === "computers"
                    ? "grid gap-3 sm:grid-cols-2"
                    : "space-y-3"
                }
              >
                {group.fields.map((field) => (
                  <div
                    key={field.key}
                    className={
                      field.type === "textarea" ? "sm:col-span-2" : undefined
                    }
                  >
                    {renderField(field)}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {error ? (
            <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
            >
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

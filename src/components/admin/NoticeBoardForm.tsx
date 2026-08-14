"use client";

import { FormEvent, useEffect, useState } from "react";
import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import type { NoticeBoardSetting } from "@/lib/notice-board-shared";

const empty: NoticeBoardSetting = {
  enabled: true,
  titleTh: "",
  titleEn: "",
  labelTh: "",
  labelEn: "",
  bodyTh: "",
  bodyEn: "",
};

export function NoticeBoardForm() {
  const { t } = useLocale();
  const copy = t.noticeBoardAdmin;
  const [form, setForm] = useState<NoticeBoardSetting>(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/notice-board")
      .then(async (res) => {
        if (!res.ok) throw new Error("load failed");
        return res.json();
      })
      .then((data) => {
        if (data.notice) setForm(data.notice);
      })
      .catch(() => setError(copy.loadFailed))
      .finally(() => setLoading(false));
  }, [copy.loadFailed]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch("/api/admin/notice-board", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notice: form }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const message = data.error || copy.saveFailed;
      setError(message);
      await Swal.fire({
        icon: "error",
        title: copy.saveFailed,
        text: message,
        confirmButtonText: copy.close,
        confirmButtonColor: "#0f2744",
      });
      return;
    }
    const data = await res.json();
    if (data.notice) setForm(data.notice);
    await Swal.fire({
      icon: "success",
      title: copy.successTitle,
      text: copy.saved,
      confirmButtonText: copy.close,
      confirmButtonColor: "#0f2744",
    });
  }

  if (loading) {
    return <p className="text-sm text-[var(--text-muted)]">{t.common.loading}</p>;
  }

  return (
    <div>
      <PageHeader title={copy.title} description={copy.description} />
      <form
        onSubmit={onSubmit}
        className="max-w-2xl space-y-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <label className="flex items-center gap-2 text-sm text-[var(--text)]">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) =>
              setForm({ ...form, enabled: e.target.checked })
            }
          />
          {copy.enabled}
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="titleTh">{copy.titleTh}</Label>
            <Input
              id="titleTh"
              value={form.titleTh}
              onChange={(e) => setForm({ ...form, titleTh: e.target.value })}
              required
              maxLength={120}
            />
          </div>
          <div>
            <Label htmlFor="titleEn">{copy.titleEn}</Label>
            <Input
              id="titleEn"
              value={form.titleEn}
              onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
              maxLength={120}
            />
          </div>
          <div>
            <Label htmlFor="labelTh">{copy.labelTh}</Label>
            <Input
              id="labelTh"
              value={form.labelTh}
              onChange={(e) => setForm({ ...form, labelTh: e.target.value })}
              maxLength={40}
            />
          </div>
          <div>
            <Label htmlFor="labelEn">{copy.labelEn}</Label>
            <Input
              id="labelEn"
              value={form.labelEn}
              onChange={(e) => setForm({ ...form, labelEn: e.target.value })}
              maxLength={40}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="bodyTh">{copy.bodyTh}</Label>
          <Textarea
            id="bodyTh"
            value={form.bodyTh}
            onChange={(e) => setForm({ ...form, bodyTh: e.target.value })}
            required
            rows={4}
          />
        </div>
        <div>
          <Label htmlFor="bodyEn">{copy.bodyEn}</Label>
          <Textarea
            id="bodyEn"
            value={form.bodyEn}
            onChange={(e) => setForm({ ...form, bodyEn: e.target.value })}
            rows={4}
          />
        </div>

        {error ? (
          <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
        ) : null}

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? t.common.saving : t.common.save}
          </Button>
        </div>
      </form>
    </div>
  );
}

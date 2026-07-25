"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import type { PublicPopup } from "@/lib/popup-utils";

const STORAGE_PREFIX = "snk_popup_seen_";

function wasSeen(id: string) {
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}${id}`) === "1";
  } catch {
    return false;
  }
}

function markSeen(id: string) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${id}`, "1");
  } catch {
    // ignore quota / private mode
  }
}

export function SitePopup() {
  const { t } = useLocale();
  const pathname = usePathname();
  const [popup, setPopup] = useState<PublicPopup | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (pathname?.startsWith("/admin/login")) {
      setOpen(false);
      return;
    }

    let cancelled = false;
    fetch("/api/popups?active=1")
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as PublicPopup | null;
      })
      .then((data) => {
        if (cancelled || !data?.id) return;
        if (data.showOnce && wasSeen(data.id)) return;
        setPopup(data);
        setOpen(true);
      })
      .catch(() => {
        // ignore network errors
      });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  function dismiss() {
    if (popup?.showOnce) markSeen(popup.id);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, popup?.id]);

  if (!open || !popup) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={t.popups.close}
        className="absolute inset-0 bg-black/55"
        onClick={dismiss}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={popup.title}
        className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
      >
        {popup.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={popup.imageUrl}
            alt=""
            className="max-h-72 w-full object-cover"
          />
        ) : null}
        <div className="px-5 py-5 md:px-6">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text)]">
            {popup.title}
          </h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-muted)]">
            {popup.body}
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {popup.linkUrl ? (
              <a
                href={popup.linkUrl}
                target={popup.linkUrl.startsWith("http") ? "_blank" : undefined}
                rel={
                  popup.linkUrl.startsWith("http")
                    ? "noopener noreferrer"
                    : undefined
                }
                onClick={dismiss}
              >
                <Button type="button">
                  {popup.linkLabel || t.popups.openLink}
                </Button>
              </a>
            ) : null}
            <Button type="button" variant="secondary" onClick={dismiss}>
              {t.popups.close}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { AdminPendingBanner } from "@/components/home/AdminPendingBanner";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { PendingCounts } from "@/lib/pending";
import {
  noticeForLocale,
  type NoticeBoardSetting,
} from "@/lib/notice-board-shared";
import { formatDate } from "@/lib/validators";

type AnnouncementItem = {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
  isPinned: boolean;
};

export function HomeContent({
  announcements,
  pending,
  isAdmin,
  noticeSetting,
}: {
  announcements: AnnouncementItem[];
  pending?: PendingCounts | null;
  isAdmin?: boolean;
  noticeSetting?: NoticeBoardSetting | null;
}) {
  const { t, locale } = useLocale();
  const notice =
    noticeSetting && noticeSetting.bodyTh.trim()
      ? noticeForLocale(noticeSetting, locale)
      : null;

  const modules = [
    {
      href: "/links",
      title: t.home.modules.links,
      description: t.home.modules.linksDesc,
    },
    {
      href: "/documents",
      title: t.home.modules.documents,
      description: t.home.modules.documentsDesc,
    },
    {
      href: "/downloads",
      title: t.home.modules.downloads,
      description: t.home.modules.downloadsDesc,
    },
    {
      href: "/announcements",
      title: t.home.modules.announcements,
      description: t.home.modules.announcementsDesc,
    },
    {
      href: "/videos",
      title: t.home.modules.videos,
      description: t.home.modules.videosDesc,
    },
    {
      href: "/wifi",
      title: t.home.modules.wifi,
      description: t.home.modules.wifiDesc,
    },
    {
      href: "/cctv",
      title: t.home.modules.cctv,
      description: t.home.modules.cctvDesc,
    },
    {
      href: "/feedback",
      title: t.home.modules.feedback,
      description: t.home.modules.feedbackDesc,
    },
    {
      href: "/faq",
      title: t.home.modules.faq,
      description: t.home.modules.faqDesc,
    },
    {
      href: "/chat",
      title: t.home.modules.chat,
      description: t.home.modules.chatDesc,
    },
  ];

  return (
    <div className="space-y-10">
      {isAdmin && pending ? <AdminPendingBanner pending={pending} /> : null}

      <section className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[linear-gradient(135deg,var(--brand-navy)_0%,#1d3f66_55%,#2a5278_100%)] px-6 py-10 text-white md:px-10 md:py-14">
        <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_20%_20%,#c5a46e_0%,transparent_35%),radial-gradient(circle_at_80%_0%,#ffffff22_0%,transparent_40%)]" />
        <div className="relative max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-accent)]">
            {t.brandName}
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight md:text-4xl">
            {t.home.welcome}
          </h1>
          <p className="mt-3 text-sm text-slate-200 md:text-base">
            {t.home.welcomeDesc}
          </p>
        </div>
      </section>

      {notice ? (
        <section
          aria-label={notice.title}
          className="relative overflow-hidden rounded-xl border-2 border-amber-400 bg-[linear-gradient(135deg,#fff7ed_0%,#ffedd5_45%,#fde68a_100%)] shadow-[0_8px_24px_-8px_rgba(180,83,9,0.45)] dark:border-amber-500 dark:bg-[linear-gradient(135deg,#422006_0%,#78350f_50%,#92400e_100%)]"
        >
          <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-amber-300/50 blur-2xl dark:bg-amber-400/20" />
          <div className="pointer-events-none absolute -bottom-10 left-10 h-28 w-28 rounded-full bg-orange-400/40 blur-2xl dark:bg-orange-500/15" />
          <div className="relative border-b border-amber-400/60 bg-amber-500 px-5 py-3 text-amber-950 md:px-6 dark:border-amber-600/50 dark:bg-amber-500 dark:text-amber-950">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight">
                {notice.title}
              </h2>
              {notice.label ? (
                <span className="rounded-md bg-amber-950 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-100">
                  {notice.label}
                </span>
              ) : null}
            </div>
          </div>
          <div className="relative px-5 py-5 md:px-6 md:py-6">
            <p className="text-base font-semibold leading-relaxed text-amber-950 md:text-lg dark:text-amber-50">
              {notice.body}
            </p>
          </div>
        </section>
      ) : null}

      <section>
        <h2 className="mb-4 font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text)]">
          {t.home.quickAccess}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {modules.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-5 transition hover:border-[var(--brand-navy)] hover:shadow-sm dark:hover:border-[var(--brand-accent)]"
            >
              <h3 className="font-semibold text-[var(--text)]">{item.title}</h3>
              <p className="mt-2 text-sm text-[var(--text-muted)]">{item.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text)]">
            {t.home.recentAnnouncements}
          </h2>
          <Link
            href="/announcements"
            className="text-sm font-medium text-[var(--brand-navy)] hover:underline dark:text-[var(--brand-accent)]"
          >
            {t.home.viewAll}
          </Link>
        </div>
        {announcements.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-8 text-sm text-[var(--text-muted)]">
            {t.home.noAnnouncements}
          </p>
        ) : (
          <ul className="space-y-3">
            {announcements.map((item) => (
              <li
                key={item.id}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium text-[var(--text)]">{item.title}</h3>
                  {item.isPinned ? (
                    <span className="rounded bg-[var(--brand-navy)] px-2 py-0.5 text-xs text-white dark:bg-[var(--brand-accent)] dark:text-[var(--brand-navy)]">
                      {t.home.pinned}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {formatDate(item.publishedAt)}
                </p>
                <p className="mt-2 line-clamp-2 text-sm text-[var(--text-muted)]">
                  {item.body}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

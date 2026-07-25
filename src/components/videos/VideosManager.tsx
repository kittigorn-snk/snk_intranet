"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { isSafeHttpUrl } from "@/lib/safe-url";

export type VideoItem = {
  id: string;
  title: string;
  description: string | null;
  software: string;
  videoUrl: string;
  embedUrl: string | null;
};

const emptyForm = {
  title: "",
  description: "",
  software: "",
  videoUrl: "",
};

export function VideosManager({
  videos,
  isAdmin,
}: {
  videos: VideoItem[];
  isAdmin: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<VideoItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const grouped = useMemo(() => {
    const map = new Map<string, VideoItem[]>();
    for (const video of videos) {
      const list = map.get(video.software) || [];
      list.push(video);
      map.set(video.software, list);
    }
    return Array.from(map.entries());
  }, [videos]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setOpen(true);
  }

  function openEdit(video: VideoItem) {
    setEditing(video);
    setForm({
      title: video.title,
      description: video.description || "",
      software: video.software,
      videoUrl: video.videoUrl,
    });
    setError("");
    setOpen(true);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch("/api/videos", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editing?.id,
        ...form,
      }),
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
    const res = await fetch(`/api/videos?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  return (
    <div>
      <PageHeader
        title={t.videos.title}
        description={t.videos.description}
        actions={
          isAdmin ? (
            <Button type="button" onClick={openCreate}>
              {t.videos.add}
            </Button>
          ) : null
        }
      />

      {grouped.length === 0 ? (
        <EmptyState
          title={t.videos.emptyTitle}
          description={isAdmin ? t.videos.emptyAdmin : t.videos.emptyPublic}
        />
      ) : (
        <div className="space-y-10">
          {grouped.map(([software, items]) => (
            <section key={software}>
              <h2 className="mb-4 font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">
                {software}
              </h2>
              <div className="grid gap-5 md:grid-cols-2">
                {items.map((video) => (
                  <article
                    key={video.id}
                    className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                  >
                    {video.embedUrl ? (
                      <div className="aspect-video bg-black">
                        <iframe
                          src={video.embedUrl}
                          title={video.title}
                          className="h-full w-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : null}
                    <div className="p-4">
                      <h3 className="font-medium text-[var(--text)]">{video.title}</h3>
                      {video.description ? (
                        <p className="mt-2 text-sm text-[var(--text-muted)]">
                          {video.description}
                        </p>
                      ) : null}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {isSafeHttpUrl(video.videoUrl) ? (
                          <a
                            href={video.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Button type="button" variant="secondary">
                              {t.common.openLink}
                            </Button>
                          </a>
                        ) : null}
                        {isAdmin ? (
                          <>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => openEdit(video)}
                            >
                              {t.common.edit}
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              onClick={() => onDelete(video.id)}
                            >
                              {t.common.delete}
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal
        open={open}
        title={editing ? t.videos.edit : t.videos.add}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="video-title">{t.common.title}</Label>
            <Input
              id="video-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="video-software">{t.common.software}</Label>
            <Input
              id="video-software"
              value={form.software}
              onChange={(e) => setForm({ ...form, software: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="video-url">{t.common.videoUrl}</Label>
            <Input
              id="video-url"
              type="url"
              value={form.videoUrl}
              onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
              required
              placeholder="https://www.youtube.com/watch?v=..."
            />
          </div>
          <div>
            <Label htmlFor="video-description">{t.common.description}</Label>
            <Textarea
              id="video-description"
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

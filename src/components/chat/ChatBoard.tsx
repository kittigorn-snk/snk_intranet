"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/validators";

export type ChatMessage = {
  id: string;
  sender: string;
  body: string;
  faqItemId?: string | null;
  createdAt: string;
};

export type ChatThreadDetail = {
  id: string;
  accessToken?: string;
  guestName: string;
  department: string | null;
  contact: string | null;
  status: string;
  lastMessageAt: string;
  createdAt: string;
  messages: ChatMessage[];
};

export type ChatThreadSummary = {
  id: string;
  guestName: string;
  department: string | null;
  contact: string | null;
  status: string;
  lastMessageAt: string;
  createdAt: string;
  messageCount: number;
  lastMessage: { sender: string; body: string; createdAt: string } | null;
};

export type FaqSuggestion = {
  id: string;
  question: string;
};

export function ChatBoard({
  isAdmin,
  initialThreads,
  faqSuggestions,
}: {
  isAdmin: boolean;
  initialThreads: ChatThreadSummary[];
  faqSuggestions: FaqSuggestion[];
}) {
  const { t } = useLocale();
  const [profile, setProfile] = useState({
    guestName: "",
    department: "",
    contact: "",
  });
  const [thread, setThread] = useState<ChatThreadDetail | null>(null);
  const [threads, setThreads] = useState(initialThreads);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adminThread, setAdminThread] = useState<ChatThreadDetail | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [booting, setBooting] = useState(!isAdmin);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  function statusLabel(key: string) {
    const map = t.chat.statuses as Record<string, string>;
    return map[key] || key;
  }

  function senderLabel(sender: string) {
    if (sender === "user") return t.chat.senderUser;
    if (sender === "admin") return t.chat.senderAdmin;
    return t.chat.senderBot;
  }

  const scrollBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollBottom();
  }, [thread?.messages.length, adminThread?.messages.length, scrollBottom]);

  useEffect(() => {
    if (isAdmin) return;
    fetch("/api/chat", { credentials: "same-origin" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as ChatThreadDetail;
        if (!data?.id) return;
        setThread(data);
        setProfile({
          guestName: data.guestName,
          department: data.department || "",
          contact: data.contact || "",
        });
      })
      .finally(() => setBooting(false));
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin || !thread?.id) return;
    const timer = setInterval(async () => {
      const res = await fetch("/api/chat", { credentials: "same-origin" });
      if (!res.ok) return;
      const data = (await res.json()) as ChatThreadDetail;
      if (data?.id) setThread(data);
    }, 5000);
    return () => clearInterval(timer);
  }, [isAdmin, thread?.id]);

  useEffect(() => {
    if (!isAdmin || !selectedId) return;
    let cancelled = false;

    async function load() {
      const res = await fetch(`/api/chat/${selectedId}`);
      if (!res.ok || cancelled) return;
      const data = (await res.json()) as ChatThreadDetail;
      setAdminThread(data);
    }

    void load();
    const timer = setInterval(load, 5000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isAdmin, selectedId]);

  useEffect(() => {
    setThreads(initialThreads);
  }, [initialThreads]);

  async function refreshAdminList() {
    const res = await fetch("/api/chat?inbox=1");
    if (!res.ok) return;
    setThreads(await res.json());
  }

  async function startOrSend(message: string) {
    const text = message.trim();
    if (!text) return;
    setLoading(true);
    setError("");

    try {
      if (!thread) {
        if (!profile.guestName.trim()) {
          setError(t.chat.nameRequired);
          setLoading(false);
          return;
        }
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            guestName: profile.guestName,
            department: profile.department,
            contact: profile.contact,
            message: text,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error || t.chat.sendFailed);
          setLoading(false);
          return;
        }
        setThread(data as ChatThreadDetail);
        setDraft("");
      } else {
        const res = await fetch("/api/chat/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ message: text }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error || t.chat.sendFailed);
          setLoading(false);
          return;
        }
        setThread(data as ChatThreadDetail);
        setDraft("");
      }
    } finally {
      setLoading(false);
    }
  }

  async function onUserSubmit(e: FormEvent) {
    e.preventDefault();
    await startOrSend(draft);
  }

  async function askAdmin() {
    await startOrSend(t.chat.askAdminPhrase);
  }

  async function onAdminReply(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || !draft.trim()) return;
    setLoading(true);
    setError("");
    const res = await fetch("/api/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: selectedId, message: draft.trim() }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(data.error || t.chat.sendFailed);
      return;
    }
    setAdminThread(data as ChatThreadDetail);
    setDraft("");
    await refreshAdminList();
  }

  async function updateStatus(status: string) {
    if (!selectedId) return;
    const res = await fetch("/api/chat", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: selectedId, status }),
    });
    if (res.ok) {
      await refreshAdminList();
      if (adminThread) setAdminThread({ ...adminThread, status });
    }
  }

  async function onDeleteThread(id: string) {
    if (!confirm(`${t.common.delete}?`)) return;
    const res = await fetch(`/api/chat?id=${id}`, { method: "DELETE" });
    if (!res.ok) return;
    if (selectedId === id) {
      setSelectedId(null);
      setAdminThread(null);
    }
    await refreshAdminList();
  }

  async function resetGuestChat() {
    await fetch("/api/chat?resetGuest=1", {
      method: "DELETE",
      credentials: "same-origin",
    });
    setThread(null);
    setDraft("");
    setError("");
  }

  function renderMessages(messages: ChatMessage[]) {
    return (
      <div className="flex h-[420px] flex-col gap-3 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4">
        {messages.map((m) => {
          const mine = m.sender === "user";
          const adminMsg = m.sender === "admin";
          return (
            <div
              key={m.id}
              className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                mine
                  ? "ml-auto bg-[var(--brand-navy)] text-white"
                  : adminMsg
                    ? "bg-emerald-100 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-50"
                    : "bg-[var(--surface)] text-[var(--text)] ring-1 ring-[var(--border)]"
              }`}
            >
              <p className="mb-1 text-[11px] font-semibold opacity-80">
                {senderLabel(m.sender)}
              </p>
              <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
              <p className="mt-1 text-[10px] opacity-70">{formatDate(m.createdAt)}</p>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    );
  }

  if (isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader title={t.chat.title} description={t.chat.adminDescription} />
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <aside className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
            <h2 className="px-1 text-sm font-semibold text-[var(--text)]">
              {t.chat.inboxTitle}
            </h2>
            {threads.length === 0 ? (
              <EmptyState title={t.chat.emptyTitle} description={t.chat.emptyDesc} />
            ) : (
              <ul className="max-h-[560px] space-y-1 overflow-y-auto">
                {threads.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full rounded-md px-3 py-2 text-left transition ${
                        selectedId === item.id
                          ? "bg-[var(--brand-navy)] text-white"
                          : "hover:bg-[var(--sidebar-hover)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{item.guestName}</span>
                        <span className="shrink-0 text-[10px] opacity-80">
                          {statusLabel(item.status)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs opacity-80">
                        {item.lastMessage?.body || "-"}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>

          <section className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
            {!adminThread ? (
              <p className="text-sm text-[var(--text-muted)]">{t.chat.selectThread}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-[var(--text)]">
                      {adminThread.guestName}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      {[adminThread.department, adminThread.contact]
                        .filter(Boolean)
                        .join(" · ") || t.chat.noContact}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm"
                      value={adminThread.status}
                      onChange={(e) => updateStatus(e.target.value)}
                    >
                      {Object.keys(t.chat.statuses).map((key) => (
                        <option key={key} value={key}>
                          {statusLabel(key)}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => onDeleteThread(adminThread.id)}
                    >
                      {t.common.delete}
                    </Button>
                  </div>
                </div>
                {renderMessages(adminThread.messages)}
                <form onSubmit={onAdminReply} className="flex flex-col gap-2">
                  <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={t.chat.replyPlaceholder}
                    rows={3}
                  />
                  {error ? (
                    <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
                  ) : null}
                  <div className="flex justify-end">
                    <Button type="submit" disabled={loading || !draft.trim()}>
                      {loading ? t.chat.sending : t.chat.send}
                    </Button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t.chat.title} description={t.chat.description} />

      <p className="text-sm text-[var(--text-muted)]">
        {t.chat.publicNote}{" "}
        <a
          href="/faq"
          className="font-medium text-[var(--brand-navy)] hover:underline dark:text-[var(--brand-accent)]"
        >
          {t.nav.faq}
        </a>
      </p>

      {booting ? (
        <p className="text-sm text-[var(--text-muted)]">{t.chat.loading}</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <aside className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="space-y-3">
              <div>
                <Label htmlFor="chat-name">{t.chat.guestName}</Label>
                <Input
                  id="chat-name"
                  value={profile.guestName}
                  disabled={!!thread}
                  onChange={(e) =>
                    setProfile({ ...profile, guestName: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <Label htmlFor="chat-dept">{t.chat.department}</Label>
                <Input
                  id="chat-dept"
                  value={profile.department}
                  disabled={!!thread}
                  onChange={(e) =>
                    setProfile({ ...profile, department: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="chat-contact">{t.chat.contact}</Label>
                <Input
                  id="chat-contact"
                  value={profile.contact}
                  disabled={!!thread}
                  onChange={(e) =>
                    setProfile({ ...profile, contact: e.target.value })
                  }
                  placeholder={t.chat.contactHint}
                />
              </div>
            </div>

            {faqSuggestions.length > 0 ? (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  {t.chat.suggestions}
                </p>
                <div className="flex flex-col gap-1.5">
                  {faqSuggestions.slice(0, 6).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="rounded-md border border-[var(--border)] px-2.5 py-2 text-left text-xs hover:border-[var(--brand-navy)]"
                      onClick={() => startOrSend(item.question)}
                      disabled={loading}
                    >
                      {item.question}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <Button type="button" variant="secondary" onClick={askAdmin} disabled={loading}>
              {t.chat.askAdmin}
            </Button>
            {thread ? (
              <Button type="button" variant="ghost" onClick={resetGuestChat}>
                {t.chat.newChat}
              </Button>
            ) : null}
          </aside>

          <section className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
            {thread ? (
              <>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-[var(--text-muted)]">
                    {t.chat.status}: {statusLabel(thread.status)}
                  </span>
                </div>
                {renderMessages(thread.messages)}
              </>
            ) : (
              <div className="flex h-[420px] items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg)] p-6 text-center text-sm text-[var(--text-muted)]">
                {t.chat.startHint}
              </div>
            )}

            <form onSubmit={onUserSubmit} className="flex flex-col gap-2">
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t.chat.messagePlaceholder}
                rows={3}
              />
              {error ? (
                <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
              ) : null}
              <div className="flex justify-end">
                <Button type="submit" disabled={loading || !draft.trim()}>
                  {loading ? t.chat.sending : t.chat.send}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

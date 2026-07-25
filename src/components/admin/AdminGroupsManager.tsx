"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";

type Group = {
  id: string;
  name: string;
  description: string | null;
  memberCount: number;
  memberIds: string[];
};

type UserOption = { id: string; username: string; displayName: string | null };

export function AdminGroupsManager({
  groups,
  users,
}: {
  groups: Group[];
  users: UserOption[];
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function createGroup(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/admin/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description, memberIds }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed");
      return;
    }
    setName("");
    setDescription("");
    setMemberIds([]);
    router.refresh();
  }

  async function removeGroup(id: string) {
    if (!confirm(t.users.confirmDeleteGroup)) return;
    await fetch("/api/admin/groups", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    router.refresh();
  }

  return (
    <div>
      <PageHeader title={t.users.groupsTitle} description={t.users.groupsDesc} />

      <form
        onSubmit={createGroup}
        className="mb-8 space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
      >
        <div>
          <Label htmlFor="gname">{t.users.groupName}</Label>
          <Input
            id="gname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="gdesc">{t.users.groupDesc}</Label>
          <Input
            id="gdesc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <fieldset className="rounded-md border border-[var(--border)] p-3">
          <legend className="px-1 text-sm">{t.users.groupMembers}</legend>
          <div className="grid max-h-48 gap-1 overflow-y-auto sm:grid-cols-2">
            {users.map((u) => (
              <label key={u.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={memberIds.includes(u.id)}
                  onChange={() =>
                    setMemberIds((prev) =>
                      prev.includes(u.id)
                        ? prev.filter((x) => x !== u.id)
                        : [...prev, u.id],
                    )
                  }
                />
                {u.username}
                {u.displayName ? ` (${u.displayName})` : ""}
              </label>
            ))}
          </div>
        </fieldset>
        {error ? (
          <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
        ) : null}
        <Button type="submit" disabled={loading}>
          {loading ? t.common.creating : t.users.createGroup}
        </Button>
      </form>

      {groups.length === 0 ? (
        <EmptyState
          title={t.users.groupsEmpty}
          description={t.users.groupsEmptyDesc}
        />
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          {groups.map((g) => (
            <li
              key={g.id}
              className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium text-[var(--text)]">{g.name}</p>
                <p className="text-sm text-[var(--text-muted)]">
                  {g.description || "—"} · {g.memberCount}{" "}
                  {t.users.members}
                </p>
              </div>
              <Button
                type="button"
                variant="danger"
                onClick={() => removeGroup(g.id)}
              >
                {t.common.delete}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

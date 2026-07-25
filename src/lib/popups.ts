import { prisma } from "@/lib/db";

export type PublicPopup = {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  linkUrl: string | null;
  linkLabel: string | null;
  showOnce: boolean;
};

function resolveImageUrl(item: {
  imageUrl: string | null;
  imageStored: string | null;
  id: string;
}) {
  if (item.imageStored) {
    return `/api/popups/${item.id}/image`;
  }
  return item.imageUrl;
}

export async function getActivePopup(): Promise<PublicPopup | null> {
  const now = new Date();
  const item = await prisma.popup.findFirst({
    where: {
      isActive: true,
      AND: [
        { OR: [{ startAt: null }, { startAt: { lte: now } }] },
        { OR: [{ endAt: null }, { endAt: { gte: now } }] },
      ],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  if (!item) return null;

  return {
    id: item.id,
    title: item.title,
    body: item.body,
    imageUrl: resolveImageUrl(item),
    linkUrl: item.linkUrl,
    linkLabel: item.linkLabel,
    showOnce: item.showOnce,
  };
}

export function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function toDateTimeLocalValue(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function parseOptionalDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date;
}

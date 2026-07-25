import { prisma } from "@/lib/db";
import type { PublicPopup } from "@/lib/popup-utils";

export type { PublicPopup } from "@/lib/popup-utils";
export {
  isHttpUrl,
  parseOptionalDate,
  toDateTimeLocalValue,
} from "@/lib/popup-utils";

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

import { prisma } from "@/lib/db";
import {
  DEFAULT_NOTICE_BOARD,
  isNoticeBoardSetting,
  NOTICE_BOARD_KEY,
  normalizeNoticeBoardSetting,
  type NoticeBoardSetting,
} from "@/lib/notice-board-shared";

export type { NoticeBoardSetting } from "@/lib/notice-board-shared";
export {
  DEFAULT_NOTICE_BOARD,
  isNoticeBoardSetting,
  noticeForLocale,
  NOTICE_BOARD_KEY,
} from "@/lib/notice-board-shared";

export async function getNoticeBoardSetting(): Promise<NoticeBoardSetting> {
  const row = await prisma.appSetting.findUnique({
    where: { key: NOTICE_BOARD_KEY },
  });
  if (!row?.value) return { ...DEFAULT_NOTICE_BOARD };
  try {
    const parsed = JSON.parse(row.value) as unknown;
    if (isNoticeBoardSetting(parsed)) return parsed;
  } catch {
    /* ignore */
  }
  return { ...DEFAULT_NOTICE_BOARD };
}

export async function setNoticeBoardSetting(next: NoticeBoardSetting) {
  const value = normalizeNoticeBoardSetting(next);
  await prisma.appSetting.upsert({
    where: { key: NOTICE_BOARD_KEY },
    create: { key: NOTICE_BOARD_KEY, value: JSON.stringify(value) },
    update: { value: JSON.stringify(value) },
  });
  return value;
}

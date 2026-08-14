export const NOTICE_BOARD_KEY = "home_notice_board";

export type NoticeBoardSetting = {
  enabled: boolean;
  titleTh: string;
  titleEn: string;
  labelTh: string;
  labelEn: string;
  bodyTh: string;
  bodyEn: string;
};

export const DEFAULT_NOTICE_BOARD: NoticeBoardSetting = {
  enabled: true,
  titleTh: "บอร์ดประชาสัมพันธ์",
  titleEn: "PR Notice Board",
  labelTh: "สำคัญ",
  labelEn: "Important",
  bodyTh:
    "วันที่ 1 ตุลาคม 2569 จะบังคับ Login ด้วย Provider หากท่านยังทำไม่ได้ สามารถติดต่อฝ่ายไอที",
  bodyEn:
    "From 1 October 2026, login with Provider will be required. If you cannot complete this, please contact the IT department.",
};

export function isNoticeBoardSetting(value: unknown): value is NoticeBoardSetting {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.enabled === "boolean" &&
    typeof v.titleTh === "string" &&
    typeof v.titleEn === "string" &&
    typeof v.labelTh === "string" &&
    typeof v.labelEn === "string" &&
    typeof v.bodyTh === "string" &&
    typeof v.bodyEn === "string"
  );
}

export function noticeForLocale(
  setting: NoticeBoardSetting,
  locale: "th" | "en",
) {
  if (locale === "en") {
    return {
      title: setting.titleEn || setting.titleTh,
      label: setting.labelEn || setting.labelTh,
      body: setting.bodyEn || setting.bodyTh,
    };
  }
  return {
    title: setting.titleTh || setting.titleEn,
    label: setting.labelTh || setting.labelEn,
    body: setting.bodyTh || setting.bodyEn,
  };
}

export function normalizeNoticeBoardSetting(
  next: NoticeBoardSetting,
): NoticeBoardSetting {
  return {
    enabled: !!next.enabled,
    titleTh: next.titleTh.trim().slice(0, 120),
    titleEn: next.titleEn.trim().slice(0, 120),
    labelTh: next.labelTh.trim().slice(0, 40),
    labelEn: next.labelEn.trim().slice(0, 40),
    bodyTh: next.bodyTh.trim().slice(0, 2000),
    bodyEn: next.bodyEn.trim().slice(0, 2000),
  };
}

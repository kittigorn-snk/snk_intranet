const EXT_MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  zip: "application/zip",
  rar: "application/vnd.rar",
  "7z": "application/x-7z-compressed",
  exe: "application/vnd.microsoft.portable-executable",
  msi: "application/x-msdownload",
  dmg: "application/x-apple-diskimage",
  pkg: "application/octet-stream",
  apk: "application/vnd.android.package-archive",
  iso: "application/x-iso9660-image",
  tar: "application/x-tar",
  gz: "application/gzip",
  txt: "text/plain",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export const DOWNLOAD_CATEGORIES = [
  "software",
  "document",
  "image",
  "other",
] as const;

export type DownloadCategory = (typeof DOWNLOAD_CATEGORIES)[number];

export const DOWNLOAD_ACCEPT =
  ".pdf,.png,.jpg,.jpeg,.webp,.gif,.zip,.rar,.7z,.exe,.msi,.dmg,.pkg,.apk,.iso,.tar,.gz,.txt,.docx,.xlsx,application/pdf,image/*";

export const DOWNLOAD_MAX_BYTES = 200 * 1024 * 1024;

export function getFileExtension(fileName: string) {
  const parts = fileName.toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() || "" : "";
}

export function resolveDownloadMime(file: File) {
  const ext = getFileExtension(file.name);
  if (!ext || !(ext in EXT_MIME)) return null;
  const byExt = EXT_MIME[ext];
  if (
    file.type &&
    file.type !== "application/octet-stream" &&
    !file.type.startsWith("image/") &&
    file.type !== byExt &&
    !(file.type === "application/x-msdownload" && (ext === "exe" || ext === "msi"))
  ) {
    // Prefer allowlisted extension mapping; browsers often send odd MIME for installers.
  }
  return byExt;
}

export function isAllowedDownloadFile(file: File) {
  return resolveDownloadMime(file) !== null;
}

export function categoryFromMime(mime: string, fallback: string): DownloadCategory {
  if (DOWNLOAD_CATEGORIES.includes(fallback as DownloadCategory)) {
    return fallback as DownloadCategory;
  }
  if (mime === "application/pdf" || mime.includes("document") || mime.includes("sheet")) {
    return "document";
  }
  if (mime.startsWith("image/")) return "image";
  if (
    mime.includes("zip") ||
    mime.includes("executable") ||
    mime.includes("msdownload") ||
    mime.includes("android") ||
    mime.includes("diskimage") ||
    mime.includes("iso") ||
    mime.includes("tar") ||
    mime.includes("gzip") ||
    mime.includes("7z") ||
    mime.includes("rar")
  ) {
    return "software";
  }
  return "other";
}

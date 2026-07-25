import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { writeAuditLog } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  DOWNLOAD_CATEGORIES,
  DOWNLOAD_MAX_BYTES,
  categoryFromMime,
  getFileExtension,
  isAllowedDownloadFile,
  resolveDownloadMime,
} from "@/lib/download-files";
import {
  assertSafeUploadPath,
  detectImageMime,
  hasPdfMagic,
  hasZipMagic,
} from "@/lib/file-magic";
import { getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString, isOptionalString } from "@/lib/validators";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "downloads");
const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

export async function GET() {
  const items = await prisma.downloadItem.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  return Response.json(items);
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "content.downloads" });
  if (!auth.ok) return auth.response;

  const form = await request.formData();
  const title = form.get("title");
  const description = form.get("description");
  const version = form.get("version");
  const categoryRaw = form.get("category");
  const sortOrderRaw = form.get("sortOrder");
  const file = form.get("file");

  if (!isNonEmptyString(title, 200) || !isOptionalString(description, 2000)) {
    return Response.json({ error: "Invalid title or description" }, { status: 400 });
  }

  if (!isOptionalString(version, 50)) {
    return Response.json({ error: "Invalid version" }, { status: 400 });
  }

  if (!(file instanceof File)) {
    return Response.json({ error: "File is required" }, { status: 400 });
  }

  if (!isAllowedDownloadFile(file)) {
    return Response.json(
      { error: "File type not allowed. Use PDF, image, or common software packages." },
      { status: 400 },
    );
  }

  if (file.size > DOWNLOAD_MAX_BYTES) {
    return Response.json({ error: "File exceeds 200MB limit" }, { status: 400 });
  }

  const mimeType = resolveDownloadMime(file)!;
  const ext = getFileExtension(file.name) || "bin";
  const categoryInput =
    typeof categoryRaw === "string" && categoryRaw.trim()
      ? categoryRaw.trim()
      : "software";
  const category = DOWNLOAD_CATEGORIES.includes(
    categoryInput as (typeof DOWNLOAD_CATEGORIES)[number],
  )
    ? categoryInput
    : categoryFromMime(mimeType, "other");

  const sortOrder =
    typeof sortOrderRaw === "string" && sortOrderRaw.trim() !== ""
      ? Math.max(0, Math.floor(Number(sortOrderRaw)) || 0)
      : 0;

  await mkdir(UPLOAD_DIR, { recursive: true });
  const storedName = `${randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (ext === "pdf" && !hasPdfMagic(buffer)) {
    return Response.json({ error: "File is not a valid PDF" }, { status: 400 });
  }
  if (IMAGE_EXTS.has(ext) && !detectImageMime(buffer)) {
    return Response.json({ error: "File is not a valid image" }, { status: 400 });
  }
  if (ext === "zip" && !hasZipMagic(buffer)) {
    return Response.json({ error: "File is not a valid ZIP archive" }, { status: 400 });
  }

  const filePath = assertSafeUploadPath(UPLOAD_DIR, storedName);
  await writeFile(filePath, buffer);

  const item = await prisma.downloadItem.create({
    data: {
      title: title.trim(),
      description:
        typeof description === "string" && description.trim()
          ? description.trim()
          : null,
      version:
        typeof version === "string" && version.trim() ? version.trim() : null,
      category,
      fileName: file.name,
      storedName,
      mimeType,
      size: file.size,
      sortOrder,
    },
  });

  void writeAuditLog({
    actor: auth.session,
    action: "download.create",
    entity: "DownloadItem",
    entityId: item.id,
    summary: `Created download ${item.title}`,
    ip: getClientIp(request),
  });

  return Response.json(item, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "content.downloads" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.downloadItem.findUnique({ where: { id } });
  if (!existing) {
    return Response.json({ error: "File not found" }, { status: 404 });
  }

  await prisma.downloadItem.delete({ where: { id } });

  try {
    const filePath = assertSafeUploadPath(UPLOAD_DIR, existing.storedName);
    await unlink(filePath);
  } catch {
    // File may already be missing.
  }

  void writeAuditLog({
    actor: auth.session,
    action: "download.delete",
    entity: "DownloadItem",
    entityId: existing.id,
    summary: `Deleted download ${existing.title}`,
    ip: getClientIp(request),
  });

  return Response.json({ ok: true });
}

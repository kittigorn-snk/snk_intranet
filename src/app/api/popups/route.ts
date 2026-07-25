import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { writeAuditLog } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getActivePopup, parseOptionalDate } from "@/lib/popups";
import { getClientIp } from "@/lib/rate-limit";
import { isSafeAppUrl, isSafeHttpUrl } from "@/lib/safe-url";
import { isNonEmptyString, isOptionalString, parseBoolean } from "@/lib/validators";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "popups");
const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const IMAGE_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

function extOf(name: string) {
  return name.toLowerCase().split(".").pop() || "";
}

async function saveImage(file: File) {
  const ext = extOf(file.name);
  if (!IMAGE_EXTS.has(ext)) {
    throw new Error("Only image files are allowed (png, jpg, webp, gif)");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image exceeds 5MB limit");
  }
  await mkdir(UPLOAD_DIR, { recursive: true });
  const storedName = `${randomUUID()}.${ext}`;
  await writeFile(
    path.join(UPLOAD_DIR, storedName),
    Buffer.from(await file.arrayBuffer()),
  );
  return { storedName, mimeHint: IMAGE_MIME[ext] };
}

async function removeStored(stored: string | null | undefined) {
  if (!stored) return;
  try {
    await unlink(path.join(UPLOAD_DIR, stored));
  } catch {
    // ignore missing file
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("active") === "1") {
    const popup = await getActivePopup();
    return Response.json(popup);
  }

  const auth = await requireAdmin({ permission: "content.popups" });
  if (!auth.ok) return auth.response;

  const items = await prisma.popup.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  return Response.json(items);
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "content.popups" });
  if (!auth.ok) return auth.response;

  const form = await request.formData();
  const title = form.get("title");
  const body = form.get("body");
  const imageUrlRaw = form.get("imageUrl");
  const linkUrlRaw = form.get("linkUrl");
  const linkLabelRaw = form.get("linkLabel");
  const image = form.get("image");

  if (!isNonEmptyString(title, 200) || !isNonEmptyString(body, 10000)) {
    return Response.json({ error: "Invalid title or body" }, { status: 400 });
  }
  if (!isOptionalString(imageUrlRaw, 500) || !isOptionalString(linkUrlRaw, 500)) {
    return Response.json({ error: "Invalid URL fields" }, { status: 400 });
  }
  if (!isOptionalString(linkLabelRaw, 100)) {
    return Response.json({ error: "Invalid link label" }, { status: 400 });
  }

  const imageUrl =
    typeof imageUrlRaw === "string" && imageUrlRaw.trim()
      ? imageUrlRaw.trim()
      : null;
  const linkUrl =
    typeof linkUrlRaw === "string" && linkUrlRaw.trim()
      ? linkUrlRaw.trim()
      : null;

  if (imageUrl && !isSafeHttpUrl(imageUrl)) {
    return Response.json({ error: "Invalid image URL" }, { status: 400 });
  }
  if (linkUrl && !isSafeAppUrl(linkUrl)) {
    return Response.json({ error: "Invalid link URL" }, { status: 400 });
  }

  const startAt = parseOptionalDate(form.get("startAt"));
  const endAt = parseOptionalDate(form.get("endAt"));
  if (startAt === undefined || endAt === undefined) {
    return Response.json({ error: "Invalid date range" }, { status: 400 });
  }
  if (startAt && endAt && endAt < startAt) {
    return Response.json({ error: "End date must be after start date" }, { status: 400 });
  }

  let imageStored: string | null = null;
  if (image instanceof File && image.size > 0) {
    try {
      const saved = await saveImage(image);
      imageStored = saved.storedName;
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : "Image upload failed" },
        { status: 400 },
      );
    }
  }

  const sortOrder = Math.max(
    0,
    Math.floor(Number(form.get("sortOrder")) || 0),
  );

  const item = await prisma.popup.create({
    data: {
      title: title.trim(),
      body: body.trim(),
      imageUrl: imageStored ? null : imageUrl,
      imageStored,
      linkUrl,
      linkLabel:
        typeof linkLabelRaw === "string" && linkLabelRaw.trim()
          ? linkLabelRaw.trim()
          : null,
      isActive: parseBoolean(form.get("isActive") ?? true),
      showOnce: parseBoolean(form.get("showOnce") ?? true),
      startAt,
      endAt,
      sortOrder,
    },
  });

  void writeAuditLog({
    actor: auth.session,
    action: "popup.create",
    entity: "Popup",
    entityId: item.id,
    summary: `Created popup ${item.title}`,
    ip: getClientIp(request),
  });

  return Response.json(item, { status: 201 });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "content.popups" });
  if (!auth.ok) return auth.response;

  const form = await request.formData();
  const id = form.get("id");
  const title = form.get("title");
  const body = form.get("body");
  const imageUrlRaw = form.get("imageUrl");
  const linkUrlRaw = form.get("linkUrl");
  const linkLabelRaw = form.get("linkLabel");
  const image = form.get("image");
  const clearImage = parseBoolean(form.get("clearImage"));

  if (!isNonEmptyString(id, 100)) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }
  if (!isNonEmptyString(title, 200) || !isNonEmptyString(body, 10000)) {
    return Response.json({ error: "Invalid title or body" }, { status: 400 });
  }
  if (!isOptionalString(imageUrlRaw, 500) || !isOptionalString(linkUrlRaw, 500)) {
    return Response.json({ error: "Invalid URL fields" }, { status: 400 });
  }
  if (!isOptionalString(linkLabelRaw, 100)) {
    return Response.json({ error: "Invalid link label" }, { status: 400 });
  }

  const existing = await prisma.popup.findUnique({ where: { id } });
  if (!existing) {
    return Response.json({ error: "Popup not found" }, { status: 404 });
  }

  const imageUrl =
    typeof imageUrlRaw === "string" && imageUrlRaw.trim()
      ? imageUrlRaw.trim()
      : null;
  const linkUrl =
    typeof linkUrlRaw === "string" && linkUrlRaw.trim()
      ? linkUrlRaw.trim()
      : null;

  if (imageUrl && !isSafeHttpUrl(imageUrl)) {
    return Response.json({ error: "Invalid image URL" }, { status: 400 });
  }
  if (linkUrl && !isSafeAppUrl(linkUrl)) {
    return Response.json({ error: "Invalid link URL" }, { status: 400 });
  }

  const startAt = parseOptionalDate(form.get("startAt"));
  const endAt = parseOptionalDate(form.get("endAt"));
  if (startAt === undefined || endAt === undefined) {
    return Response.json({ error: "Invalid date range" }, { status: 400 });
  }
  if (startAt && endAt && endAt < startAt) {
    return Response.json({ error: "End date must be after start date" }, { status: 400 });
  }

  let imageStored = existing.imageStored;
  let nextImageUrl = imageUrl;

  if (clearImage) {
    await removeStored(existing.imageStored);
    imageStored = null;
    nextImageUrl = null;
  }

  if (image instanceof File && image.size > 0) {
    try {
      const saved = await saveImage(image);
      await removeStored(existing.imageStored);
      imageStored = saved.storedName;
      nextImageUrl = null;
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : "Image upload failed" },
        { status: 400 },
      );
    }
  }

  const sortOrder = Math.max(
    0,
    Math.floor(Number(form.get("sortOrder")) || 0),
  );

  const item = await prisma.popup.update({
    where: { id },
    data: {
      title: title.trim(),
      body: body.trim(),
      imageUrl: imageStored ? null : nextImageUrl,
      imageStored,
      linkUrl,
      linkLabel:
        typeof linkLabelRaw === "string" && linkLabelRaw.trim()
          ? linkLabelRaw.trim()
          : null,
      isActive: parseBoolean(form.get("isActive")),
      showOnce: parseBoolean(form.get("showOnce")),
      startAt,
      endAt,
      sortOrder,
    },
  });

  return Response.json(item);
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "content.popups" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.popup.findUnique({ where: { id } });
  if (!existing) {
    return Response.json({ error: "Popup not found" }, { status: 404 });
  }

  await prisma.popup.delete({ where: { id } });
  await removeStored(existing.imageStored);

  void writeAuditLog({
    actor: auth.session,
    action: "popup.delete",
    entity: "Popup",
    entityId: existing.id,
    summary: `Deleted popup ${existing.title}`,
    ip: getClientIp(request),
  });

  return Response.json({ ok: true });
}

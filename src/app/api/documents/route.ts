import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { writeAuditLog } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { assertSafeUploadPath, hasPdfMagic } from "@/lib/file-magic";
import { getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString, isOptionalString } from "@/lib/validators";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "documents");

export async function GET() {
  const documents = await prisma.document.findMany({
    orderBy: { createdAt: "desc" },
  });
  return Response.json(documents);
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "content.documents" });
  if (!auth.ok) return auth.response;

  const form = await request.formData();
  const title = form.get("title");
  const description = form.get("description");
  const file = form.get("file");

  if (!isNonEmptyString(title, 200) || !isOptionalString(description, 2000)) {
    return Response.json({ error: "Invalid title or description" }, { status: 400 });
  }

  if (!(file instanceof File)) {
    return Response.json({ error: "PDF file is required" }, { status: 400 });
  }

  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return Response.json({ error: "Only PDF files are allowed" }, { status: 400 });
  }

  const maxBytes = 20 * 1024 * 1024;
  if (file.size > maxBytes) {
    return Response.json({ error: "File exceeds 20MB limit" }, { status: 400 });
  }

  await mkdir(UPLOAD_DIR, { recursive: true });
  const storedName = `${randomUUID()}.pdf`;
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasPdfMagic(buffer)) {
    return Response.json({ error: "File is not a valid PDF" }, { status: 400 });
  }

  const filePath = assertSafeUploadPath(UPLOAD_DIR, storedName);
  await writeFile(filePath, buffer);

  const document = await prisma.document.create({
    data: {
      title: title.trim(),
      description:
        typeof description === "string" && description.trim()
          ? description.trim()
          : null,
      fileName: file.name,
      storedName,
      mimeType: "application/pdf",
      size: file.size,
    },
  });

  void writeAuditLog({
    actor: auth.session,
    action: "document.create",
    entity: "Document",
    entityId: document.id,
    summary: `Created document ${document.title}`,
    ip: getClientIp(request),
  });

  return Response.json(document, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "content.documents" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.document.findUnique({ where: { id } });
  if (!existing) {
    return Response.json({ error: "Document not found" }, { status: 404 });
  }

  await prisma.document.delete({ where: { id } });

  try {
    const filePath = assertSafeUploadPath(UPLOAD_DIR, existing.storedName);
    await unlink(filePath);
  } catch {
    // File may already be missing; metadata deletion still succeeds.
  }

  void writeAuditLog({
    actor: auth.session,
    action: "document.delete",
    entity: "Document",
    entityId: existing.id,
    summary: `Deleted document ${existing.title}`,
    ip: getClientIp(request),
  });

  return Response.json({ ok: true });
}

import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { assertSafeUploadPath } from "@/lib/file-magic";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "documents");

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const document = await prisma.document.findUnique({ where: { id } });

  if (!document) {
    return Response.json({ error: "Document not found" }, { status: 404 });
  }

  try {
    const filePath = assertSafeUploadPath(UPLOAD_DIR, document.storedName);
    const data = await readFile(filePath);
    return new Response(data, {
      headers: {
        "Content-Type": document.mimeType || "application/pdf",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(document.fileName)}"`,
        "Content-Length": String(document.size),
      },
    });
  } catch {
    return Response.json({ error: "File missing on server" }, { status: 404 });
  }
}

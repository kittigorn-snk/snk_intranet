import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { assertSafeUploadPath } from "@/lib/file-magic";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "downloads");

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const item = await prisma.downloadItem.findUnique({ where: { id } });

  if (!item) {
    return Response.json({ error: "File not found" }, { status: 404 });
  }

  try {
    const filePath = assertSafeUploadPath(UPLOAD_DIR, item.storedName);
    const data = await readFile(filePath);
    const safeName = item.fileName.replace(/"/g, "");
    const inline =
      new URL(request.url).searchParams.get("inline") === "1" &&
      item.mimeType.startsWith("image/");
    return new Response(data, {
      headers: {
        "Content-Type": item.mimeType || "application/octet-stream",
        "Content-Disposition": inline
          ? `inline; filename*=UTF-8''${encodeURIComponent(safeName)}`
          : `attachment; filename="${encodeURIComponent(safeName)}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
        "Content-Length": String(item.size),
        ...(inline ? { "Cache-Control": "public, max-age=3600" } : {}),
      },
    });
  } catch {
    return Response.json({ error: "File missing on server" }, { status: 404 });
  }
}

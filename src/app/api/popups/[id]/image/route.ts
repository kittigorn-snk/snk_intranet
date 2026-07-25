import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";

const MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const item = await prisma.popup.findUnique({ where: { id } });
  if (!item?.imageStored) {
    return Response.json({ error: "Image not found" }, { status: 404 });
  }

  try {
    const filePath = path.join(
      process.cwd(),
      "uploads",
      "popups",
      item.imageStored,
    );
    const data = await readFile(filePath);
    const ext = item.imageStored.split(".").pop()?.toLowerCase() || "png";
    return new Response(data, {
      headers: {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return Response.json({ error: "Image missing on server" }, { status: 404 });
  }
}

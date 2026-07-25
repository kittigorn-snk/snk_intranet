import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isSafeHttpUrl } from "@/lib/safe-url";
import { isNonEmptyString, isOptionalString, toEmbedUrl } from "@/lib/validators";

export async function GET() {
  const videos = await prisma.videoTutorial.findMany({
    orderBy: [{ software: "asc" }, { title: "asc" }],
  });
  return Response.json(videos);
}

function validateVideoUrl(raw: string) {
  const videoUrl = raw.trim();
  if (!isSafeHttpUrl(videoUrl)) {
    return {
      error:
        "Video URL must be a public http(s) link (javascript:/data:/private hosts are blocked)",
    } as const;
  }
  return { videoUrl } as const;
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "content.videos" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (
    !isNonEmptyString(body?.title, 200) ||
    !isNonEmptyString(body?.software, 100) ||
    !isNonEmptyString(body?.videoUrl, 2000) ||
    !isOptionalString(body?.description, 2000)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const checked = validateVideoUrl(body.videoUrl);
  if ("error" in checked) {
    return Response.json({ error: checked.error }, { status: 400 });
  }
  const { videoUrl } = checked;

  const video = await prisma.videoTutorial.create({
    data: {
      title: body.title.trim(),
      software: body.software.trim(),
      videoUrl,
      description: body.description?.trim() || null,
      embedUrl: toEmbedUrl(videoUrl),
    },
  });

  return Response.json(video, { status: 201 });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "content.videos" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (
    !isNonEmptyString(body?.id, 100) ||
    !isNonEmptyString(body?.title, 200) ||
    !isNonEmptyString(body?.software, 100) ||
    !isNonEmptyString(body?.videoUrl, 2000) ||
    !isOptionalString(body?.description, 2000)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const checked = validateVideoUrl(body.videoUrl);
  if ("error" in checked) {
    return Response.json({ error: checked.error }, { status: 400 });
  }
  const { videoUrl } = checked;

  try {
    const video = await prisma.videoTutorial.update({
      where: { id: body.id },
      data: {
        title: body.title.trim(),
        software: body.software.trim(),
        videoUrl,
        description: body.description?.trim() || null,
        embedUrl: toEmbedUrl(videoUrl),
      },
    });
    return Response.json(video);
  } catch {
    return Response.json({ error: "Video not found" }, { status: 404 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "content.videos" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    await prisma.videoTutorial.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Video not found" }, { status: 404 });
  }
}

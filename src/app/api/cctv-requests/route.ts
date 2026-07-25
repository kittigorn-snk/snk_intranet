import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notifyAdmins } from "@/lib/notify";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString, isOptionalString } from "@/lib/validators";

const ACCESS_TYPES = new Set(["live", "playback", "both"]);
const STATUSES = new Set(["new", "reviewing", "approved", "rejected", "completed"]);

function parseDateTime(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export async function GET() {
  const auth = await requireAdmin({ permission: "requests.cctv" });
  if (!auth.ok) return auth.response;

  const items = await prisma.cctvRequest.findMany({
    orderBy: { createdAt: "desc" },
  });
  return Response.json(items);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`cctv:${ip}`, { limit: 6, windowMs: 60 * 60 * 1000 });
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many submissions. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      },
    );
  }

  const body = await request.json().catch(() => null);
  const requesterName = body?.requesterName;
  const employeeId = body?.employeeId;
  const department = body?.department;
  const position = body?.position;
  const contact = body?.contact;
  const supervisorName = body?.supervisorName;
  const accessType =
    typeof body?.accessType === "string" ? body.accessType.trim() : "";
  const cameraZone = body?.cameraZone;
  const purpose = body?.purpose;
  const incidentRef = body?.incidentRef;
  const startAt = parseDateTime(body?.startAt);
  const endAt = parseDateTime(body?.endAt);
  const policyAccepted = body?.policyAccepted === true;

  if (
    !isNonEmptyString(requesterName, 100) ||
    !isNonEmptyString(department, 100) ||
    !isNonEmptyString(position, 100) ||
    !isNonEmptyString(contact, 150) ||
    !isNonEmptyString(cameraZone, 200) ||
    !isNonEmptyString(purpose, 4000) ||
    !ACCESS_TYPES.has(accessType) ||
    !isOptionalString(employeeId, 50) ||
    !isOptionalString(supervisorName, 100) ||
    !isOptionalString(incidentRef, 100) ||
    !startAt ||
    !endAt ||
    !policyAccepted
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (endAt.getTime() < startAt.getTime()) {
    return Response.json(
      { error: "End time must be on or after start time" },
      { status: 400 },
    );
  }

  // Limit request window to 30 days for security policy
  const maxMs = 30 * 24 * 60 * 60 * 1000;
  if (endAt.getTime() - startAt.getTime() > maxMs) {
    return Response.json(
      { error: "Requested period cannot exceed 30 days" },
      { status: 400 },
    );
  }

  const item = await prisma.cctvRequest.create({
    data: {
      requesterName: requesterName.trim(),
      employeeId:
        typeof employeeId === "string" && employeeId.trim()
          ? employeeId.trim()
          : null,
      department: department.trim(),
      position: position.trim(),
      contact: contact.trim(),
      supervisorName:
        typeof supervisorName === "string" && supervisorName.trim()
          ? supervisorName.trim()
          : null,
      accessType,
      cameraZone: cameraZone.trim(),
      purpose: purpose.trim(),
      incidentRef:
        typeof incidentRef === "string" && incidentRef.trim()
          ? incidentRef.trim()
          : null,
      startAt,
      endAt,
      policyAccepted: true,
      status: "new",
    },
  });

  void notifyAdmins({
    title: "คำร้องขอเข้าดูกล้อง CCTV ใหม่",
    summary: `ผู้ขอ: ${item.requesterName}\nหน่วยงาน: ${item.department}\nจุดกล้อง: ${item.cameraZone}\nประเภท: ${item.accessType}\n${item.purpose.slice(0, 300)}`,
    path: "/cctv",
  });

  return Response.json({ ok: true, id: item.id }, { status: 201 });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "requests.cctv" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!isNonEmptyString(body?.id, 100)) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  const data: { status?: string; adminNote?: string | null } = {};

  if (body.status !== undefined) {
    if (typeof body.status !== "string" || !STATUSES.has(body.status)) {
      return Response.json({ error: "Invalid status" }, { status: 400 });
    }
    data.status = body.status;
  }

  if (body.adminNote !== undefined) {
    if (!isOptionalString(body.adminNote, 5000)) {
      return Response.json({ error: "Invalid admin note" }, { status: 400 });
    }
    data.adminNote =
      typeof body.adminNote === "string" && body.adminNote.trim()
        ? body.adminNote.trim()
        : null;
  }

  try {
    const item = await prisma.cctvRequest.update({
      where: { id: body.id },
      data,
    });
    return Response.json(item);
  } catch {
    return Response.json({ error: "Request not found" }, { status: 404 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "requests.cctv" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    await prisma.cctvRequest.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Request not found" }, { status: 404 });
  }
}

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notifyAdmins } from "@/lib/notify";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString, isOptionalString } from "@/lib/validators";

const DEVICE_TYPES = new Set(["phone", "laptop", "tablet", "other"]);
const STATUSES = new Set(["new", "approved", "rejected", "completed"]);

function parseDate(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export async function GET() {
  const auth = await requireAdmin({ permission: "requests.wifi" });
  if (!auth.ok) return auth.response;

  const items = await prisma.wifiRequest.findMany({
    orderBy: { createdAt: "desc" },
  });
  return Response.json(items);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`wifi:${ip}`, { limit: 8, windowMs: 60 * 60 * 1000 });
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
  const department = body?.department;
  const contact = body?.contact;
  const guestName = body?.guestName;
  const deviceType =
    typeof body?.deviceType === "string" ? body.deviceType.trim() : "";
  const purpose = body?.purpose;
  const deviceCount = Number(body?.deviceCount);
  const startDate = parseDate(body?.startDate);
  const endDateRaw = body?.endDate;
  const endDate =
    endDateRaw === undefined || endDateRaw === null || endDateRaw === ""
      ? null
      : parseDate(endDateRaw);

  if (
    !isNonEmptyString(requesterName, 100) ||
    !isNonEmptyString(department, 100) ||
    !isNonEmptyString(contact, 150) ||
    !isNonEmptyString(purpose, 3000) ||
    !DEVICE_TYPES.has(deviceType) ||
    !isOptionalString(guestName, 150) ||
    !Number.isInteger(deviceCount) ||
    deviceCount < 1 ||
    deviceCount > 20 ||
    !startDate ||
    (endDateRaw !== undefined &&
      endDateRaw !== null &&
      endDateRaw !== "" &&
      !endDate)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (endDate && endDate.getTime() < startDate.getTime()) {
    return Response.json(
      { error: "End date must be on or after start date" },
      { status: 400 },
    );
  }

  const item = await prisma.wifiRequest.create({
    data: {
      requesterName: requesterName.trim(),
      department: department.trim(),
      contact: contact.trim(),
      guestName:
        typeof guestName === "string" && guestName.trim()
          ? guestName.trim()
          : null,
      deviceType,
      deviceCount,
      purpose: purpose.trim(),
      startDate,
      endDate,
      status: "new",
    },
  });

  void notifyAdmins({
    title: "คำร้องขอ WiFi Hotspot ใหม่",
    summary: `ผู้ขอ: ${item.requesterName}\nหน่วยงาน: ${item.department}\nอุปกรณ์: ${item.deviceType} x${item.deviceCount}\n${item.purpose.slice(0, 300)}`,
    path: "/wifi",
  });

  return Response.json({ ok: true, id: item.id }, { status: 201 });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "requests.wifi" });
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
    const item = await prisma.wifiRequest.update({
      where: { id: body.id },
      data,
    });
    return Response.json(item);
  } catch {
    return Response.json({ error: "Request not found" }, { status: 404 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "requests.wifi" });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    await prisma.wifiRequest.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Request not found" }, { status: 404 });
  }
}

import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  INVENTORY_CONFIG,
  isInventoryKind,
  type InventoryKind,
} from "@/lib/inventory";
import { isNonEmptyString, isOptionalString } from "@/lib/validators";

function modelFor(kind: InventoryKind) {
  switch (kind) {
    case "computers":
      return prisma.computerAsset;
    case "software":
      return prisma.softwareAsset;
    case "cctv":
      return prisma.cctvCamera;
    case "iot":
      return prisma.iotDevice;
  }
}

function parsePayload(kind: InventoryKind, body: Record<string, unknown> | null) {
  const config = INVENTORY_CONFIG[kind];
  const data: Record<string, unknown> = {};

  for (const field of config.fields) {
    const raw = body?.[field.key];
    if (field.type === "number") {
      if (raw === "" || raw === null || raw === undefined) {
        data[field.key] = null;
        continue;
      }
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) {
        return { error: `Invalid ${field.key}` };
      }
      data[field.key] = Math.floor(n);
      continue;
    }
    if (field.type === "date") {
      if (raw === "" || raw === null || raw === undefined) {
        data[field.key] = null;
        continue;
      }
      if (typeof raw !== "string") return { error: `Invalid ${field.key}` };
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return { error: `Invalid ${field.key}` };
      data[field.key] = d;
      continue;
    }

    if (field.type === "select" && field.options) {
      if (raw === "" || raw === null || raw === undefined) {
        if (field.required) return { error: `Invalid ${field.key}` };
        data[field.key] = null;
        continue;
      }
      if (typeof raw !== "string") return { error: `Invalid ${field.key}` };
      const allowed = new Set(field.options.map((o) => o.value));
      if (!allowed.has(raw)) return { error: `Invalid ${field.key}` };
      data[field.key] = raw;
      continue;
    }

    if (field.required) {
      if (!isNonEmptyString(raw, field.max ?? 200)) {
        return { error: `Invalid ${field.key}` };
      }
      data[field.key] = raw.trim();
      continue;
    }

    if (!isOptionalString(raw, field.max ?? 2000)) {
      return { error: `Invalid ${field.key}` };
    }
    data[field.key] =
      typeof raw === "string" && raw.trim() ? raw.trim() : null;
  }

  return { data };
}

const DATE_KEYS = new Set([
  "expiresAt",
  "purchaseDate",
  "warrantyExpiry",
  "lastRiskAssessedAt",
]);

function serializeItem(kind: InventoryKind, item: Record<string, unknown>) {
  const next: Record<string, unknown> = { ...item };
  for (const key of DATE_KEYS) {
    const value = next[key];
    if (value instanceof Date) {
      next[key] = value.toISOString().slice(0, 10);
    }
  }
  if (next.createdAt instanceof Date) {
    next.createdAt = next.createdAt.toISOString();
  }
  if (next.updatedAt instanceof Date) {
    next.updatedAt = next.updatedAt.toISOString();
  }
  void kind;
  return next;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ kind: string }> },
) {
  const { kind: rawKind } = await context.params;
  if (!isInventoryKind(rawKind)) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const config = INVENTORY_CONFIG[rawKind];
  const auth = await requireAdmin({ permission: config.permission });
  if (!auth.ok) return auth.response;

  const items = await modelFor(rawKind).findMany({
    orderBy: [{ name: "asc" }],
  });
  return Response.json(
    items.map((item) => serializeItem(rawKind, item as Record<string, unknown>)),
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ kind: string }> },
) {
  const { kind: rawKind } = await context.params;
  if (!isInventoryKind(rawKind)) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const config = INVENTORY_CONFIG[rawKind];
  const auth = await requireAdmin({ permission: config.permission });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const parsed = parsePayload(rawKind, body);
  if ("error" in parsed) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const created = await modelFor(rawKind).create({
    data: parsed.data as never,
  });
  return Response.json(
    serializeItem(rawKind, created as Record<string, unknown>),
    { status: 201 },
  );
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ kind: string }> },
) {
  const { kind: rawKind } = await context.params;
  if (!isInventoryKind(rawKind)) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const config = INVENTORY_CONFIG[rawKind];
  const auth = await requireAdmin({ permission: config.permission });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!isNonEmptyString(body?.id, 100)) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }
  const parsed = parsePayload(rawKind, body);
  if ("error" in parsed) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const updated = await modelFor(rawKind).update({
      where: { id: body.id },
      data: parsed.data as never,
    });
    return Response.json(
      serializeItem(rawKind, updated as Record<string, unknown>),
    );
  } catch {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ kind: string }> },
) {
  const { kind: rawKind } = await context.params;
  if (!isInventoryKind(rawKind)) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const config = INVENTORY_CONFIG[rawKind];
  const auth = await requireAdmin({ permission: config.permission });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    await modelFor(rawKind).delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
}

import { requireAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString, isOptionalString } from "@/lib/validators";

export async function GET() {
  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) return auth.response;

  const groups = await prisma.adminGroup.findMany({
    orderBy: { name: "asc" },
    include: {
      members: true,
    },
  });

  return Response.json(
    groups.map((g) => ({
      id: g.id,
      name: g.name,
      description: g.description,
      memberCount: g.members.length,
      memberIds: g.members.map((m) => m.userId),
      createdAt: g.createdAt.toISOString(),
    })),
  );
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description = body?.description;
  const memberIds = Array.isArray(body?.memberIds)
    ? body.memberIds.filter((id: unknown): id is string => typeof id === "string")
    : [];

  if (!isNonEmptyString(name, 100)) {
    return Response.json({ error: "Group name is required" }, { status: 400 });
  }
  if (!isOptionalString(description, 300)) {
    return Response.json({ error: "Invalid description" }, { status: 400 });
  }

  const group = await prisma.adminGroup.create({
    data: {
      name,
      description:
        typeof description === "string" && description.trim()
          ? description.trim()
          : null,
      members: {
        create: memberIds.map((userId: string) => ({ userId })),
      },
    },
  });

  void writeAuditLog({
    actor: auth.session,
    action: "group.create",
    entity: "AdminGroup",
    entityId: group.id,
    summary: `Created admin group ${group.name}`,
    ip: getClientIp(request),
  });

  return Response.json({ id: group.id, name: group.name }, { status: 201 });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!isNonEmptyString(body?.id, 100)) {
    return Response.json({ error: "Group id required" }, { status: 400 });
  }

  const data: { name?: string; description?: string | null } = {};
  if (body.name !== undefined) {
    if (!isNonEmptyString(body.name, 100)) {
      return Response.json({ error: "Invalid name" }, { status: 400 });
    }
    data.name = body.name.trim();
  }
  if (body.description !== undefined) {
    data.description =
      typeof body.description === "string" && body.description.trim()
        ? body.description.trim().slice(0, 300)
        : null;
  }

  await prisma.adminGroup.update({ where: { id: body.id }, data });

  if (Array.isArray(body.memberIds)) {
    const memberIds = body.memberIds.filter(
      (id: unknown): id is string => typeof id === "string",
    );
    await prisma.$transaction([
      prisma.adminGroupMember.deleteMany({ where: { groupId: body.id } }),
      prisma.adminGroupMember.createMany({
        data: memberIds.map((userId: string) => ({
          groupId: body.id,
          userId,
        })),
      }),
    ]);
  }

  void writeAuditLog({
    actor: auth.session,
    action: "group.update",
    entity: "AdminGroup",
    entityId: body.id,
    summary: `Updated admin group ${body.id}`,
    ip: getClientIp(request),
  });

  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!isNonEmptyString(body?.id, 100)) {
    return Response.json({ error: "Group id required" }, { status: 400 });
  }

  await prisma.adminGroup.delete({ where: { id: body.id } });
  void writeAuditLog({
    actor: auth.session,
    action: "group.delete",
    entity: "AdminGroup",
    entityId: body.id,
    summary: `Deleted admin group ${body.id}`,
    ip: getClientIp(request),
  });

  return Response.json({ ok: true });
}

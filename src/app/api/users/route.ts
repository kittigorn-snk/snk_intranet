import { bumpSessionVersion, requireAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { isStaffRole, STAFF_ROLES } from "@/lib/permissions";
import { hashPassword } from "@/lib/password";
import { isValidUsername, validatePasswordStrength } from "@/lib/password-policy";
import { getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString, isOptionalString, parseBoolean } from "@/lib/validators";

function publicUser(user: {
  id: string;
  username: string;
  displayName: string | null;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    failedLoginAttempts: user.failedLoginAttempts,
    lockedUntil: user.lockedUntil,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

export async function GET() {
  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) return auth.response;

  const users = await prisma.user.findMany({
    orderBy: { username: "asc" },
  });

  return Response.json(users.map(publicUser));
}

export async function POST(request: Request) {
  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = body?.password;
  const displayName = body?.displayName;
  const role =
    typeof body?.role === "string" && isStaffRole(body.role) ? body.role : "admin";

  if (!isValidUsername(username) || !isNonEmptyString(password, 200)) {
    return Response.json({ error: "Valid username and password are required" }, { status: 400 });
  }

  if (!isOptionalString(displayName, 100)) {
    return Response.json({ error: "Invalid display name" }, { status: 400 });
  }

  if (!STAFF_ROLES.includes(role)) {
    return Response.json({ error: "Invalid role" }, { status: 400 });
  }

  const strengthError = validatePasswordStrength(password);
  if (strengthError) {
    return Response.json({ error: strengthError }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    return Response.json({ error: "Username already exists" }, { status: 409 });
  }

  const user = await prisma.user.create({
    data: {
      username,
      passwordHash: await hashPassword(password),
      displayName:
        typeof displayName === "string" && displayName.trim()
          ? displayName.trim()
          : null,
      role,
      isActive: true,
      mustChangePassword: true,
    },
  });

  void writeAuditLog({
    actor: auth.session,
    action: "user.create",
    entity: "User",
    entityId: user.id,
    summary: `Created user ${user.username} (${user.role})`,
    ip: getClientIp(request),
  });

  return Response.json(publicUser(user), { status: 201 });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "users.manage" });
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!isNonEmptyString(body?.id, 100)) {
    return Response.json({ error: "User id is required" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id: body.id } });
  if (!target) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  const data: {
    displayName?: string | null;
    isActive?: boolean;
    mustChangePassword?: boolean;
    passwordHash?: string;
    failedLoginAttempts?: number;
    lockedUntil?: Date | null;
    role?: string;
    sessionVersion?: { increment: number };
  } = {};

  if (body.displayName !== undefined) {
    if (!isOptionalString(body.displayName, 100)) {
      return Response.json({ error: "Invalid display name" }, { status: 400 });
    }
    data.displayName =
      typeof body.displayName === "string" && body.displayName.trim()
        ? body.displayName.trim()
        : null;
  }

  if (body.role !== undefined) {
    if (typeof body.role !== "string" || !isStaffRole(body.role)) {
      return Response.json({ error: "Invalid role" }, { status: 400 });
    }
    data.role = body.role;
    data.sessionVersion = { increment: 1 };
  }

  if (body.isActive !== undefined) {
    const nextActive = parseBoolean(body.isActive);
    if (!nextActive && target.id === auth.session.userId) {
      return Response.json(
        { error: "You cannot deactivate your own account" },
        { status: 400 },
      );
    }

    if (!nextActive) {
      const activeCount = await prisma.user.count({ where: { isActive: true } });
      if (activeCount <= 1 && target.isActive) {
        return Response.json(
          { error: "Cannot deactivate the last active admin" },
          { status: 400 },
        );
      }
      data.sessionVersion = { increment: 1 };
    }

    data.isActive = nextActive;
  }

  if (body.unlock === true) {
    data.failedLoginAttempts = 0;
    data.lockedUntil = null;
  }

  if (body.password !== undefined) {
    if (!isNonEmptyString(body.password, 200)) {
      return Response.json({ error: "Invalid password" }, { status: 400 });
    }
    const strengthError = validatePasswordStrength(body.password);
    if (strengthError) {
      return Response.json({ error: strengthError }, { status: 400 });
    }
    data.passwordHash = await hashPassword(body.password);
    data.mustChangePassword = true;
    data.failedLoginAttempts = 0;
    data.lockedUntil = null;
    data.sessionVersion = { increment: 1 };
  }

  const updated = await prisma.user.update({
    where: { id: target.id },
    data,
  });

  void writeAuditLog({
    actor: auth.session,
    action: "user.update",
    entity: "User",
    entityId: updated.id,
    summary: `Updated user ${updated.username}`,
    ip: getClientIp(request),
  });

  if (data.sessionVersion && updated.id === auth.session.userId) {
    await bumpSessionVersion(updated.id);
  }

  return Response.json(publicUser(updated));
}

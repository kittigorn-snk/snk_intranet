import {
  bumpSessionVersion,
  createInviteToken,
  requireAdmin,
  revokeAllSessions,
} from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import {
  isPermission,
  isStaffRole,
  serializeExtraPermissions,
  STAFF_ROLES,
  type Permission,
} from "@/lib/permissions";
import { hashPassword } from "@/lib/password";
import {
  assertPasswordNotReused,
  recordPasswordChange,
} from "@/lib/password-history";
import { isValidUsername, validatePasswordStrength } from "@/lib/password-policy";
import {
  canAssignRole,
  canGrantExtraPermissions,
  canManageUser,
} from "@/lib/role-policy";
import { getClientIp } from "@/lib/rate-limit";
import {
  notifySuperadminsUserEvent,
  sendInviteEmail,
} from "@/lib/notify";
import { isNonEmptyString, isOptionalString, parseBoolean } from "@/lib/validators";

function appBaseUrl() {
  return (process.env.APP_BASE_URL || "http://localhost:3007").replace(/\/$/, "");
}

function publicUser(user: {
  id: string;
  username: string;
  displayName: string | null;
  role: string;
  department: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  lastLoginIp: string | null;
  expiresAt: Date | null;
  passwordChangedAt: Date | null;
  totpEnabled: boolean;
  extraPermissions: string | null;
  email: string | null;
  createdAt: Date;
}) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    department: user.department,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    failedLoginAttempts: user.failedLoginAttempts,
    lockedUntil: user.lockedUntil,
    lastLoginAt: user.lastLoginAt,
    lastLoginIp: user.lastLoginIp,
    expiresAt: user.expiresAt,
    passwordChangedAt: user.passwordChangedAt,
    totpEnabled: user.totpEnabled,
    extraPermissions: user.extraPermissions,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function parseExtra(body: unknown): Permission[] | null {
  if (body === undefined || body === null) return null;
  if (!Array.isArray(body)) return null;
  return body.filter((p): p is Permission => typeof p === "string" && isPermission(p));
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
  const mode = body?.mode === "invite" ? "invite" : "create";
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const displayName = body?.displayName;
  const department =
    typeof body?.department === "string" && body.department.trim()
      ? body.department.trim().slice(0, 100)
      : null;
  const email =
    typeof body?.email === "string" && body.email.trim()
      ? body.email.trim().toLowerCase().slice(0, 150)
      : null;
  const role =
    typeof body?.role === "string" && isStaffRole(body.role) ? body.role : "admin";
  const extra = parseExtra(body?.extraPermissions);
  const accountExpiresAt =
    typeof body?.expiresAt === "string" && body.expiresAt
      ? new Date(body.expiresAt)
      : null;

  if (!isValidUsername(username)) {
    return Response.json({ error: "Valid username is required" }, { status: 400 });
  }
  if (!isOptionalString(displayName, 100)) {
    return Response.json({ error: "Invalid display name" }, { status: 400 });
  }
  if (!STAFF_ROLES.includes(role)) {
    return Response.json({ error: "Invalid role" }, { status: 400 });
  }
  if (!canAssignRole(auth.session.role, role)) {
    return Response.json(
      {
        error:
          "You cannot assign this role. Only superadmin may assign admin/superadmin.",
      },
      { status: 403 },
    );
  }
  if (extra && !canGrantExtraPermissions(auth.session.role, extra)) {
    return Response.json(
      {
        error:
          "You cannot grant one or more of these permissions (users.manage / audit.read require superadmin).",
      },
      { status: 403 },
    );
  }
  if (accountExpiresAt && Number.isNaN(accountExpiresAt.getTime())) {
    return Response.json({ error: "Invalid account expiry date" }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    return Response.json({ error: "Username already exists" }, { status: 409 });
  }

  if (mode === "invite") {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: "Valid email is required for invite" }, { status: 400 });
    }

    const { token, tokenHash } = createInviteToken();
    const inviteDays = Number(process.env.ADMIN_INVITE_DAYS || 7);
    const expiresAt = new Date(
      Date.now() + Math.max(1, inviteDays) * 24 * 60 * 60 * 1000,
    );

    const invite = await prisma.adminInvite.create({
      data: {
        email,
        username,
        displayName:
          typeof displayName === "string" && displayName.trim()
            ? displayName.trim()
            : null,
        role,
        department,
        accountExpiresAt,
        extraPermissions: extra ? serializeExtraPermissions(extra) : null,
        tokenHash,
        expiresAt,
        invitedById: auth.session.userId,
        invitedByName: auth.session.username,
      },
    });

    const inviteUrl = `${appBaseUrl()}/admin/invite/${token}`;
    const mail = await sendInviteEmail({
      to: email,
      username,
      inviteUrl,
      invitedBy: auth.session.username,
    });

    void writeAuditLog({
      actor: auth.session,
      action: "user.invite",
      entity: "AdminInvite",
      entityId: invite.id,
      summary: `Invited ${username} (${role}) to ${email}`,
      ip: getClientIp(request),
    });

    void notifySuperadminsUserEvent({
      title: "เชิญผู้ดูแลระบบใหม่",
      summary: `${auth.session.username} เชิญ ${username} (${role}) ทาง ${email}`,
      path: "/admin/users",
    });

    return Response.json(
      {
        ok: true,
        inviteId: invite.id,
        emailSent: mail.ok,
        inviteUrl: mail.ok ? undefined : inviteUrl,
        mailError: mail.ok ? undefined : mail.error,
      },
      { status: 201 },
    );
  }

  const password = body?.password;
  if (!isNonEmptyString(password, 200)) {
    return Response.json({ error: "Password is required" }, { status: 400 });
  }
  const strengthError = validatePasswordStrength(password);
  if (strengthError) {
    return Response.json({ error: strengthError }, { status: 400 });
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
      department,
      email,
      expiresAt: accountExpiresAt,
      extraPermissions: extra ? serializeExtraPermissions(extra) : null,
      isActive: true,
      mustChangePassword: true,
      passwordChangedAt: new Date(),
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

  void notifySuperadminsUserEvent({
    title: "สร้างผู้ดูแลระบบใหม่",
    summary: `${auth.session.username} สร้าง ${user.username} (${user.role})`,
    path: `/admin/users/${user.id}`,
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

  if (
    !canManageUser(
      auth.session.role,
      target.role,
      auth.session.userId,
      target.id,
    )
  ) {
    return Response.json(
      { error: "Only superadmin can manage superadmin accounts" },
      { status: 403 },
    );
  }

  const data: {
    displayName?: string | null;
    department?: string | null;
    email?: string | null;
    isActive?: boolean;
    mustChangePassword?: boolean;
    passwordHash?: string;
    passwordChangedAt?: Date;
    failedLoginAttempts?: number;
    lockedUntil?: Date | null;
    role?: string;
    expiresAt?: Date | null;
    extraPermissions?: string | null;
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

  if (body.department !== undefined) {
    data.department =
      typeof body.department === "string" && body.department.trim()
        ? body.department.trim().slice(0, 100)
        : null;
  }

  if (body.email !== undefined) {
    data.email =
      typeof body.email === "string" && body.email.trim()
        ? body.email.trim().toLowerCase().slice(0, 150)
        : null;
  }

  if (body.expiresAt !== undefined) {
    if (body.expiresAt === null || body.expiresAt === "") {
      data.expiresAt = null;
    } else {
      const d = new Date(body.expiresAt);
      if (Number.isNaN(d.getTime())) {
        return Response.json({ error: "Invalid expiry date" }, { status: 400 });
      }
      data.expiresAt = d;
    }
  }

  if (body.extraPermissions !== undefined) {
    const extra = parseExtra(body.extraPermissions);
    if (extra === null) {
      return Response.json({ error: "Invalid permissions" }, { status: 400 });
    }
    if (!canGrantExtraPermissions(auth.session.role, extra)) {
      return Response.json(
        {
          error:
            "You cannot grant one or more of these permissions (users.manage / audit.read require superadmin).",
        },
        { status: 403 },
      );
    }
    data.extraPermissions = serializeExtraPermissions(extra);
    data.sessionVersion = { increment: 1 };
  }

  if (body.role !== undefined) {
    if (typeof body.role !== "string" || !isStaffRole(body.role)) {
      return Response.json({ error: "Invalid role" }, { status: 400 });
    }
    if (!canAssignRole(auth.session.role, body.role)) {
      return Response.json(
        {
          error:
            "You cannot assign this role. Only superadmin may assign admin/superadmin.",
        },
        { status: 403 },
      );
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

  if (body.revokeSessions === true) {
    await revokeAllSessions(target.id);
    void writeAuditLog({
      actor: auth.session,
      action: "user.sessions.revoke_all",
      entity: "User",
      entityId: target.id,
      summary: `Revoked all sessions for ${target.username}`,
      ip: getClientIp(request),
    });
    const refreshed = await prisma.user.findUnique({ where: { id: target.id } });
    return Response.json(refreshed ? publicUser(refreshed) : { ok: true });
  }

  if (body.password !== undefined) {
    if (!isNonEmptyString(body.password, 200)) {
      return Response.json({ error: "Invalid password" }, { status: 400 });
    }
    const strengthError = validatePasswordStrength(body.password);
    if (strengthError) {
      return Response.json({ error: strengthError }, { status: 400 });
    }
    const reuseError = await assertPasswordNotReused(target.id, body.password);
    if (reuseError) {
      return Response.json({ error: reuseError }, { status: 400 });
    }
    await recordPasswordChange(target.id, target.passwordHash);
    data.passwordHash = await hashPassword(body.password);
    data.mustChangePassword = true;
    data.passwordChangedAt = new Date();
    data.failedLoginAttempts = 0;
    data.lockedUntil = null;
    data.sessionVersion = { increment: 1 };
  }

  const updated = await prisma.user.update({
    where: { id: target.id },
    data,
  });

  if (Array.isArray(body.groupIds)) {
    const groupIds = body.groupIds.filter(
      (id: unknown): id is string => typeof id === "string" && id.length <= 100,
    );
    const existingGroups = await prisma.adminGroup.findMany({
      where: { id: { in: groupIds } },
      select: { id: true },
    });
    const validIds = existingGroups.map((g) => g.id);
    await prisma.$transaction([
      prisma.adminGroupMember.deleteMany({ where: { userId: target.id } }),
      prisma.adminGroupMember.createMany({
        data: validIds.map((groupId) => ({
          groupId,
          userId: target.id,
        })),
      }),
    ]);
  }

  void writeAuditLog({
    actor: auth.session,
    action: "user.update",
    entity: "User",
    entityId: updated.id,
    summary: `Updated user ${updated.username}`,
    ip: getClientIp(request),
  });

  if (body.role !== undefined && body.role !== target.role) {
    void notifySuperadminsUserEvent({
      title: "เปลี่ยนบทบาทผู้ดูแล",
      summary: `${auth.session.username} เปลี่ยน ${updated.username}: ${target.role} → ${updated.role}`,
      path: `/admin/users/${updated.id}`,
    });
  }

  if (data.sessionVersion && updated.id === auth.session.userId) {
    await bumpSessionVersion(updated.id);
  }

  return Response.json(publicUser(updated));
}

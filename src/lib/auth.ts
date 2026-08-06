import { cookies } from "next/headers";
import { createHmac, createHash, randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db";
import {
  hasPermission,
  isStaffRole,
  permissionsForUser,
  type Permission,
} from "@/lib/permissions";
import {
  getAdminLoginMode,
  isPrivilegedAdminRole,
} from "@/lib/auth-settings";
import { isPasswordExpired } from "@/lib/password-history";
import { verifyPasswordSafe } from "@/lib/password";
import { verifyTotpCode } from "@/lib/totp";

const COOKIE_NAME = "snk_admin_session";
const TWO_FA_COOKIE = "snk_2fa_pending";
const MAX_AGE_SECONDS = 60 * 60 * 12; // 12 hours
const TWO_FA_MAX_AGE = 5 * 60;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export type SessionUser = {
  userId: string;
  username: string;
  role: string;
  sessionVersion: number;
};

function getSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is not configured");
  }
  if (secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters");
  }
  return secret;
}

function sign(value: string) {
  return createHmac("sha256", getSecret()).update(value).digest("hex");
}

function b64url(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function fromB64url(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function cookieSecure() {
  return (
    process.env.NODE_ENV === "production" ||
    process.env.FORCE_HTTPS === "true" ||
    process.env.COOKIE_SECURE === "true"
  );
}

function encodeSession(user: SessionUser, sessionId: string) {
  const expiresAt = Date.now() + MAX_AGE_SECONDS * 1000;
  const payload = [
    sessionId,
    String(expiresAt),
    user.userId,
    b64url(user.username),
    user.role,
    String(user.sessionVersion),
  ].join(".");
  const signature = sign(payload);
  return `${payload}.${signature}`;
}

export async function createSession(
  user: SessionUser,
  meta?: { ip?: string; userAgent?: string },
) {
  const sessionId = randomBytes(32).toString("hex");
  await prisma.adminSession.create({
    data: {
      id: sessionId,
      userId: user.userId,
      ip: meta?.ip?.slice(0, 80) || null,
      userAgent: meta?.userAgent?.slice(0, 300) || null,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, encodeSession(user, sessionId), {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
  return sessionId;
}

export async function clearSession() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE_NAME)?.value;
  if (raw) {
    const sessionId = raw.split(".")[0];
    if (sessionId) {
      await prisma.adminSession
        .updateMany({
          where: { id: sessionId, revokedAt: null },
          data: { revokedAt: new Date() },
        })
        .catch(() => undefined);
    }
  }
  cookieStore.delete(COOKIE_NAME);
  cookieStore.delete(TWO_FA_COOKIE);
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE_NAME)?.value;
  if (!raw) return null;

  const parts = raw.split(".");
  if (parts.length !== 7) return null;

  const [sessionId, expiresAt, userId, usernameB64, role, sessionVersion, signature] =
    parts;
  const payload = [
    sessionId,
    expiresAt,
    userId,
    usernameB64,
    role,
    sessionVersion,
  ].join(".");
  const expected = sign(payload);

  try {
    const valid = timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expected),
    );
    if (!valid) return null;
  } catch {
    return null;
  }

  if (Number(expiresAt) < Date.now()) return null;
  if (!userId || !usernameB64 || !isStaffRole(role)) return null;

  let username = "";
  try {
    username = fromB64url(usernameB64);
  } catch {
    return null;
  }
  if (!username) return null;

  const dbSession = await prisma.adminSession.findUnique({
    where: { id: sessionId },
    select: { revokedAt: true, userId: true },
  });
  if (!dbSession || dbSession.revokedAt || dbSession.userId !== userId) {
    return null;
  }

  return {
    userId,
    username,
    role,
    sessionVersion: Number(sessionVersion) || 0,
  };
}

function accountExpired(expiresAt: Date | null | undefined) {
  return !!expiresAt && expiresAt.getTime() <= Date.now();
}

type RequireOptions = {
  permission?: Permission;
  /** Allow access even when mustChangePassword is true */
  allowPasswordChangePending?: boolean;
  /** Allow access while privileged admin must enroll TOTP under password_2fa policy */
  allowTotpSetupPending?: boolean;
};

export async function requireAdmin(options: RequireOptions = {}) {
  const session = await getSession();
  if (!session) {
    return {
      ok: false as const,
      response: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      username: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
      sessionVersion: true,
      expiresAt: true,
      passwordChangedAt: true,
      extraPermissions: true,
      totpEnabled: true,
      totpSecret: true,
    },
  });

  if (!user || !user.isActive || !isStaffRole(user.role)) {
    await clearSession();
    return {
      ok: false as const,
      response: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (accountExpired(user.expiresAt)) {
    await clearSession();
    return {
      ok: false as const,
      response: Response.json({ error: "Account expired" }, { status: 403 }),
    };
  }

  if (user.sessionVersion !== session.sessionVersion) {
    await clearSession();
    return {
      ok: false as const,
      response: Response.json({ error: "Session expired" }, { status: 401 }),
    };
  }

  const passwordExpired = isPasswordExpired(user.passwordChangedAt);
  const mustChange = user.mustChangePassword || passwordExpired;

  if (mustChange && !options.allowPasswordChangePending) {
    return {
      ok: false as const,
      response: Response.json(
        { error: "Password change required" },
        { status: 403 },
      ),
    };
  }

  let mustSetup2fa = false;
  if (isPrivilegedAdminRole(user.role)) {
    const mode = await getAdminLoginMode();
    mustSetup2fa =
      mode === "password_2fa" && !(user.totpEnabled && user.totpSecret);
  }

  if (mustSetup2fa && !options.allowTotpSetupPending) {
    return {
      ok: false as const,
      response: Response.json(
        { error: "2FA setup required" },
        { status: 403 },
      ),
    };
  }

  if (
    options.permission &&
    !hasPermission(
      { role: user.role, extraPermissions: user.extraPermissions },
      options.permission,
    )
  ) {
    return {
      ok: false as const,
      response: Response.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return {
    ok: true as const,
    session: {
      userId: user.id,
      username: user.username,
      role: user.role,
      sessionVersion: user.sessionVersion,
    } satisfies SessionUser,
    mustChangePassword: mustChange,
    mustSetup2fa,
    permissions: permissionsForUser(user),
  };
}

export async function isAdmin() {
  const session = await getSession();
  if (!session) return false;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      isActive: true,
      role: true,
      sessionVersion: true,
      expiresAt: true,
    },
  });
  return (
    !!user &&
    user.isActive &&
    isStaffRole(user.role) &&
    user.sessionVersion === session.sessionVersion &&
    !accountExpired(user.expiresAt)
  );
}

export type AuthResult =
  | {
      ok: true;
      user: SessionUser;
      needs2fa?: false;
      /** Admin login mode requires OTP but user has not enrolled yet */
      mustSetup2fa?: boolean;
    }
  | { ok: true; needs2fa: true; pendingToken: string }
  | { ok: false; error: string; status: number };

export async function authenticateUser(
  username: string,
  password: string,
): Promise<AuthResult> {
  const normalized = username.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { username: normalized },
  });

  if (user?.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    await verifyPasswordSafe(password, user.passwordHash);
    return {
      ok: false,
      error: "Account temporarily locked. Try again later.",
      status: 423,
    };
  }

  const passwordOk = await verifyPasswordSafe(password, user?.passwordHash);

  if (!user || !user.isActive || !passwordOk) {
    if (user && user.isActive) {
      const attempts = user.failedLoginAttempts + 1;
      const lockedUntil =
        attempts >= MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
          : null;

      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,
          lockedUntil,
        },
      });

      if (lockedUntil) {
        return {
          ok: false,
          error: "Account temporarily locked. Try again later.",
          status: 423,
        };
      }
    }

    return {
      ok: false,
      error: "Invalid username or password",
      status: 401,
    };
  }

  if (!isStaffRole(user.role)) {
    return {
      ok: false,
      error: "Invalid username or password",
      status: 401,
    };
  }

  if (accountExpired(user.expiresAt)) {
    return {
      ok: false,
      error: "This account has expired. Contact a superadmin.",
      status: 403,
    };
  }

  const loginMode = await getAdminLoginMode();
  const privileged = isPrivilegedAdminRole(user.role);
  const hasTotp = !!(user.totpEnabled && user.totpSecret);

  // Org setting: password-only for admin/superadmin (skip OTP even if enrolled).
  // Other roles keep personal TOTP when enabled.
  const requireOtp =
    privileged ? loginMode === "password_2fa" : hasTotp;

  if (requireOtp && hasTotp) {
    const pendingToken = await createTwoFactorPending(user.id);
    return { ok: true, needs2fa: true, pendingToken };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    },
  });

  return {
    ok: true,
    user: {
      userId: user.id,
      username: user.username,
      role: user.role,
      sessionVersion: user.sessionVersion,
    },
    mustSetup2fa: requireOtp && !hasTotp,
  };
}

export async function createTwoFactorPending(userId: string) {
  const token = randomBytes(24).toString("hex");
  const expiresAt = Date.now() + TWO_FA_MAX_AGE * 1000;
  const payload = `${token}.${userId}.${expiresAt}`;
  const value = `${payload}.${sign(payload)}`;
  const cookieStore = await cookies();
  cookieStore.set(TWO_FA_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: TWO_FA_MAX_AGE,
  });
  return token;
}

export async function completeTwoFactorLogin(code: string): Promise<AuthResult> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(TWO_FA_COOKIE)?.value;
  if (!raw) {
    return { ok: false, error: "2FA session expired. Sign in again.", status: 401 };
  }

  const parts = raw.split(".");
  if (parts.length !== 4) {
    return { ok: false, error: "Invalid 2FA session", status: 401 };
  }
  const [token, userId, expiresAt, signature] = parts;
  const payload = `${token}.${userId}.${expiresAt}`;
  try {
    if (
      !timingSafeEqual(Buffer.from(signature), Buffer.from(sign(payload)))
    ) {
      return { ok: false, error: "Invalid 2FA session", status: 401 };
    }
  } catch {
    return { ok: false, error: "Invalid 2FA session", status: 401 };
  }

  if (Number(expiresAt) < Date.now()) {
    cookieStore.delete(TWO_FA_COOKIE);
    return { ok: false, error: "2FA session expired. Sign in again.", status: 401 };
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive || !user.totpEnabled || !user.totpSecret) {
    return { ok: false, error: "Unauthorized", status: 401 };
  }

  if (!verifyTotpCode(user.totpSecret, code)) {
    return { ok: false, error: "Invalid authentication code", status: 401 };
  }

  cookieStore.delete(TWO_FA_COOKIE);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    },
  });

  return {
    ok: true,
    user: {
      userId: user.id,
      username: user.username,
      role: user.role,
      sessionVersion: user.sessionVersion,
    },
  };
}

export async function bumpSessionVersion(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { sessionVersion: { increment: 1 } },
  });
}

export async function revokeAllSessions(userId: string) {
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { sessionVersion: { increment: 1 } },
    }),
    prisma.adminSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
}

export async function revokeSession(sessionId: string, userId: string) {
  await prisma.adminSession.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export function hashInviteToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createInviteToken() {
  const token = randomBytes(32).toString("hex");
  return { token, tokenHash: hashInviteToken(token) };
}

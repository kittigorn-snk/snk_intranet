import { cookies } from "next/headers";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db";
import {
  hasPermission,
  isStaffRole,
  type Permission,
} from "@/lib/permissions";
import { verifyPasswordSafe } from "@/lib/password";

const COOKIE_NAME = "snk_admin_session";
const MAX_AGE_SECONDS = 60 * 60 * 12; // 12 hours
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

function encodeSession(user: SessionUser) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = Date.now() + MAX_AGE_SECONDS * 1000;
  const payload = [
    token,
    String(expiresAt),
    user.userId,
    b64url(user.username),
    user.role,
    String(user.sessionVersion),
  ].join(".");
  const signature = sign(payload);
  return `${payload}.${signature}`;
}

export async function createSession(user: SessionUser) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, encodeSession(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE_NAME)?.value;
  if (!raw) return null;

  const parts = raw.split(".");
  // token.expiresAt.userId.usernameB64.role.sessionVersion.signature
  if (parts.length !== 7) return null;

  const [token, expiresAt, userId, usernameB64, role, sessionVersion, signature] =
    parts;
  const payload = [token, expiresAt, userId, usernameB64, role, sessionVersion].join(
    ".",
  );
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

  return {
    userId,
    username,
    role,
    sessionVersion: Number(sessionVersion) || 0,
  };
}

type RequireOptions = {
  permission?: Permission;
  /** Allow access even when mustChangePassword is true */
  allowPasswordChangePending?: boolean;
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
    },
  });

  if (!user || !user.isActive || !isStaffRole(user.role)) {
    await clearSession();
    return {
      ok: false as const,
      response: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (user.sessionVersion !== session.sessionVersion) {
    await clearSession();
    return {
      ok: false as const,
      response: Response.json({ error: "Session expired" }, { status: 401 }),
    };
  }

  if (user.mustChangePassword && !options.allowPasswordChangePending) {
    return {
      ok: false as const,
      response: Response.json(
        { error: "Password change required" },
        { status: 403 },
      ),
    };
  }

  if (options.permission && !hasPermission(user.role, options.permission)) {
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
  };
}

export async function isAdmin() {
  const session = await getSession();
  if (!session) return false;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { isActive: true, role: true, sessionVersion: true },
  });
  return (
    !!user &&
    user.isActive &&
    isStaffRole(user.role) &&
    user.sessionVersion === session.sessionVersion
  );
}

export type AuthResult =
  | { ok: true; user: SessionUser }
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

import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";

const HISTORY_LIMIT = 5;

export function passwordMaxAgeDays() {
  const n = Number(process.env.PASSWORD_MAX_AGE_DAYS || 90);
  return Number.isFinite(n) && n > 0 ? n : 90;
}

export function isPasswordExpired(passwordChangedAt: Date | null | undefined) {
  // Legacy accounts without a timestamp are not force-expired until they change once.
  if (!passwordChangedAt) return false;
  const maxMs = passwordMaxAgeDays() * 24 * 60 * 60 * 1000;
  return Date.now() - passwordChangedAt.getTime() > maxMs;
}

export async function assertPasswordNotReused(userId: string, newPassword: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (user && (await verifyPassword(newPassword, user.passwordHash))) {
    return "New password must be different from the current password";
  }

  const history = await prisma.passwordHistory.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: HISTORY_LIMIT,
  });

  for (const row of history) {
    if (await verifyPassword(newPassword, row.passwordHash)) {
      return `Password was used recently. Choose a new password (last ${HISTORY_LIMIT}).`;
    }
  }
  return null;
}

export async function recordPasswordChange(userId: string, previousHash: string) {
  await prisma.passwordHistory.create({
    data: { userId, passwordHash: previousHash },
  });

  const old = await prisma.passwordHistory.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    skip: HISTORY_LIMIT,
    select: { id: true },
  });
  if (old.length > 0) {
    await prisma.passwordHistory.deleteMany({
      where: { id: { in: old.map((r) => r.id) } },
    });
  }
}

export async function hashAndPreparePasswordUpdate(
  userId: string,
  newPassword: string,
  previousHash: string,
) {
  const reuseError = await assertPasswordNotReused(userId, newPassword);
  if (reuseError) return { error: reuseError as string };

  await recordPasswordChange(userId, previousHash);
  return {
    data: {
      passwordHash: await hashPassword(newPassword),
      passwordChangedAt: new Date(),
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
      sessionVersion: { increment: 1 as const },
    },
  };
}

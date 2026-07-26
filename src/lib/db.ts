import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

function isClosedConnectionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: string; message?: string };
  const message = e.message ?? "";
  return (
    e.code === "P1017" ||
    e.code === "P1001" ||
    e.code === "P1008" ||
    /Server has closed the connection/i.test(message) ||
    /Can't reach database server/i.test(message) ||
    /Connection lost/i.test(message) ||
    /Connection reset/i.test(message) ||
    /closed the connection/i.test(message)
  );
}

/**
 * MariaDB/MySQL on this host may default client charset to tis620.
 * Prisma URL charset params are not always applied, so we force utf8mb4
 * before every model query (required for Thai text).
 *
 * Idle MySQL connections are often closed by wait_timeout; Prisma then
 * surfaces P1017 on the next SET NAMES. Recover with one reconnect+retry.
 */
function createPrismaClient() {
  const base = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  let recovering: Promise<void> | null = null;

  async function ensureUtf8mb4() {
    await base.$executeRawUnsafe(
      "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
  }

  async function recoverConnection() {
    if (!recovering) {
      recovering = (async () => {
        await base.$disconnect().catch(() => undefined);
        await base.$connect();
      })().finally(() => {
        recovering = null;
      });
    }
    await recovering;
  }

  async function withUtf8mb4<T>(run: () => Promise<T>): Promise<T> {
    try {
      await ensureUtf8mb4();
      return await run();
    } catch (error) {
      if (!isClosedConnectionError(error)) throw error;
      await recoverConnection();
      await ensureUtf8mb4();
      return run();
    }
  }

  return base.$extends({
    query: {
      async $allOperations({ operation, args, query }) {
        // Avoid recursion for the charset bootstrap itself.
        if (
          operation === "$executeRaw" ||
          operation === "$executeRawUnsafe" ||
          operation === "$queryRaw" ||
          operation === "$queryRawUnsafe"
        ) {
          return query(args);
        }

        return withUtf8mb4(() => query(args));
      },
    },
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

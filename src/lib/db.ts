import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

/**
 * MariaDB/MySQL on this host may default client charset to tis620.
 * Prisma URL charset params are not always applied, so we force utf8mb4
 * before every model query (required for Thai text).
 */
function createPrismaClient() {
  const base = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  async function ensureUtf8mb4() {
    await base.$executeRawUnsafe(
      "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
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

        await ensureUtf8mb4();
        return query(args);
      },
    },
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

function createPrismaClient() {
  const base = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  let charsetReady: Promise<void> | null = null;

  async function ensureCharset() {
    if (!charsetReady) {
      charsetReady = base
        .$executeRawUnsafe("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci")
        .then(() => undefined)
        .catch((err) => {
          charsetReady = null;
          throw err;
        });
    }
    await charsetReady;
  }

  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          await ensureCharset();
          return query(args);
        },
      },
    },
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

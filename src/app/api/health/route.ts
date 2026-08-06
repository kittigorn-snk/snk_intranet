import { prisma } from "@/lib/db";

/**
 * Public liveness/readiness probe for reverse proxies and monitors.
 * Does not expose secrets, hostnames, or internal check details.
 */
export async function GET() {
  const started = Date.now();
  let db = false;
  try {
    await prisma.$queryRawUnsafe("SELECT 1");
    db = true;
  } catch {
    db = false;
  }

  const status = db ? "ok" : "error";
  const code = db ? 200 : 503;

  return Response.json(
    {
      status,
      db,
      uptimeSec: Math.floor(process.uptime()),
      latencyMs: Date.now() - started,
    },
    {
      status: code,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

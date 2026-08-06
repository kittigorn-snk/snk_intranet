import { writeAgentHeartbeat } from "@/lib/health-store";
import { getClientIp } from "@/lib/rate-limit";
import { isNonEmptyString, isOptionalString } from "@/lib/validators";

function authorized(request: Request) {
  const key = process.env.AGENT_API_KEY?.trim();
  if (!key) return false;
  const header = request.headers.get("authorization") || "";
  return header === `Bearer ${key}`;
}

/**
 * Inventory / monitoring agents POST here to report they are alive.
 * Auth: Authorization: Bearer $AGENT_API_KEY
 */
export async function POST(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  const name =
    typeof body?.name === "string" && body.name.trim()
      ? body.name.trim().slice(0, 100)
      : "default-agent";
  const host =
    typeof body?.host === "string" && body.host.trim()
      ? body.host.trim().slice(0, 200)
      : "";
  if (body?.meta != null && !isOptionalString(body.meta, 2000)) {
    return Response.json({ error: "Invalid meta" }, { status: 400 });
  }
  if (!isNonEmptyString(name, 100)) {
    return Response.json({ error: "Invalid name" }, { status: 400 });
  }

  const ip = getClientIp(request);
  const payload = {
    at: new Date().toISOString(),
    name,
    host,
    ip,
    meta:
      typeof body?.meta === "string" && body.meta.trim()
        ? body.meta.trim().slice(0, 2000)
        : undefined,
  };

  try {
    await writeAgentHeartbeat(payload);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "persist failed";
    return Response.json({ error: msg }, { status: 503 });
  }

  return Response.json({ ok: true, heartbeat: payload });
}

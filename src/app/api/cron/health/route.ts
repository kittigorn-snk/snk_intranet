import { collectSystemHealth } from "@/lib/system-health";
import { maybeNotifyHealthIssues } from "@/lib/health-extras";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") || "";
  return header === `Bearer ${secret}`;
}

/** Periodic health scan + admin alert on errors (cooldown 6h per fingerprint). */
export async function POST(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const report = await collectSystemHealth();
  const notify = await maybeNotifyHealthIssues(report);

  return Response.json({
    ok: true,
    summary: report.summary,
    notify,
    checkedAt: report.checkedAt,
  });
}

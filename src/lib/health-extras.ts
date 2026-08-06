import { readdir, stat } from "fs/promises";
import path from "path";
import { notifyAdmins } from "@/lib/notify";
import {
  readAgentHeartbeat,
  readHealthAlertState,
  writeHealthAlertState,
} from "@/lib/health-store";
import type { HealthCheckItem, SystemHealthReport } from "@/lib/system-health";

const BACKUP_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const AGENT_STALE_MS = 24 * 60 * 60 * 1000;
const ALERT_COOLDOWN_MS = 6 * 60 * 60 * 1000;

export async function getLatestBackupInfo(): Promise<{
  status: HealthCheckItem["status"];
  detail: string;
  path?: string;
  mtime?: string;
}> {
  const root = path.join(process.cwd(), "backups");
  try {
    const entries = await readdir(root, { withFileTypes: true });
    let latest: { full: string; mtime: number } | null = null;
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isFile()) continue;
      if (entry.name.startsWith(".")) continue;
      const full = path.join(root, entry.name);
      const s = await stat(full);
      const mtime = s.mtimeMs;
      if (!latest || mtime > latest.mtime) latest = { full, mtime };
    }
    if (!latest) {
      return { status: "warn", detail: "no backups found" };
    }
    const age = Date.now() - latest.mtime;
    const when = new Date(latest.mtime).toISOString();
    if (age > BACKUP_MAX_AGE_MS) {
      return {
        status: "warn",
        detail: `stale (${when})`,
        path: latest.full,
        mtime: when,
      };
    }
    return {
      status: "ok",
      detail: when,
      path: latest.full,
      mtime: when,
    };
  } catch {
    return { status: "warn", detail: "backups/ missing or unreadable" };
  }
}

export async function getAgentHealthCheck(): Promise<HealthCheckItem> {
  try {
    const hb = await readAgentHeartbeat();
    if (!hb) {
      return {
        id: "agent",
        status: "warn",
        detail: "no agent connected",
      };
    }
    const age = Date.now() - new Date(hb.at).getTime();
    if (Number.isNaN(age) || age > AGENT_STALE_MS) {
      return {
        id: "agent",
        status: "warn",
        detail: `stale ${hb.name} @ ${hb.at}`,
      };
    }
    return {
      id: "agent",
      status: "ok",
      detail: `${hb.name} @ ${hb.at}${hb.host ? ` (${hb.host})` : ""}`,
    };
  } catch {
    return {
      id: "agent",
      status: "warn",
      detail: "no agent connected",
    };
  }
}

export async function maybeNotifyHealthIssues(report: SystemHealthReport) {
  const errors = report.checks.filter((c) => c.status === "error");
  if (errors.length === 0) return { sent: false, reason: "no_errors" as const };

  const fingerprint = errors
    .map((e) => e.id)
    .sort()
    .join(",");
  const prev = await readHealthAlertState();
  const now = Date.now();
  if (
    prev &&
    prev.fingerprint === fingerprint &&
    now - new Date(prev.sentAt).getTime() < ALERT_COOLDOWN_MS
  ) {
    return { sent: false, reason: "cooldown" as const };
  }

  const summary = errors
    .map((e) => `- ${e.id}: ${e.detail}`)
    .join("\n");

  await notifyAdmins({
    title: "System health alert",
    summary: `พบปัญหาสุขภาพระบบ ${errors.length} รายการ:\n${summary}`,
    path: "/admin/health",
  });

  await writeHealthAlertState({
    fingerprint,
    sentAt: new Date().toISOString(),
  });

  return { sent: true, reason: "notified" as const, errors: errors.length };
}

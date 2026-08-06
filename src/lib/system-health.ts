import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { getAdminLoginMode } from "@/lib/auth-settings";
import {
  getAgentHealthCheck,
  getLatestBackupInfo,
} from "@/lib/health-extras";
import { isSsoEnabled } from "@/lib/sso";

export type HealthStatus = "ok" | "warn" | "error";

export type HealthCheckItem = {
  id: string;
  status: HealthStatus;
  detail: string;
};

export type HealthTableCount = {
  name: string;
  count: number | null;
  error?: string;
};

export type SystemHealthReport = {
  checkedAt: string;
  checks: HealthCheckItem[];
  tables: HealthTableCount[];
  tableExpected: number;
  summary: { ok: number; warn: number; error: number };
};

function dbTargetFromUrl(raw?: string) {
  if (!raw) return { host: "—", port: "—", database: "—", user: "—" };
  try {
    const u = new URL(raw);
    return {
      host: u.hostname || "—",
      port: u.port || "3306",
      database: u.pathname.replace(/^\//, "").split("?")[0] || "—",
      user: decodeURIComponent(u.username || "—"),
    };
  } catch {
    return { host: "—", port: "—", database: "—", user: "—" };
  }
}

async function dirWritable(dir: string) {
  try {
    await mkdir(dir, { recursive: true });
    const probe = path.join(dir, `.health-write-${process.pid}`);
    await writeFile(probe, "ok", "utf8");
    await unlink(probe);
    return true;
  } catch {
    return false;
  }
}

function smtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim(),
  );
}

function telegramConfigured() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
}

const TABLE_MODELS: { name: string; count: () => Promise<number> }[] = [
  { name: "User", count: () => prisma.user.count() },
  { name: "AdminSession", count: () => prisma.adminSession.count() },
  { name: "AdminGroup", count: () => prisma.adminGroup.count() },
  { name: "AuditLog", count: () => prisma.auditLog.count() },
  { name: "Link", count: () => prisma.link.count() },
  { name: "Document", count: () => prisma.document.count() },
  { name: "DownloadItem", count: () => prisma.downloadItem.count() },
  { name: "Announcement", count: () => prisma.announcement.count() },
  { name: "VideoTutorial", count: () => prisma.videoTutorial.count() },
  { name: "FaqItem", count: () => prisma.faqItem.count() },
  { name: "Popup", count: () => prisma.popup.count() },
  { name: "Feedback", count: () => prisma.feedback.count() },
  { name: "WifiRequest", count: () => prisma.wifiRequest.count() },
  { name: "CctvRequest", count: () => prisma.cctvRequest.count() },
  { name: "ChatThread", count: () => prisma.chatThread.count() },
  { name: "ChatMessage", count: () => prisma.chatMessage.count() },
  { name: "ComputerAsset", count: () => prisma.computerAsset.count() },
  { name: "SoftwareAsset", count: () => prisma.softwareAsset.count() },
  { name: "CctvCamera", count: () => prisma.cctvCamera.count() },
  { name: "IotDevice", count: () => prisma.iotDevice.count() },
  { name: "AppSetting", count: () => prisma.appSetting.count() },
  { name: "_prisma_migrations", count: async () => {
    const rows = await prisma.$queryRawUnsafe<{ c: bigint | number }[]>(
      "SELECT COUNT(*) AS c FROM _prisma_migrations",
    );
    return Number(rows[0]?.c ?? 0);
  }},
];

export async function collectSystemHealth(): Promise<SystemHealthReport> {
  const checks: HealthCheckItem[] = [];
  const dbInfo = dbTargetFromUrl(process.env.DATABASE_URL);

  checks.push({
    id: "node",
    status: "ok",
    detail: process.version,
  });

  checks.push({
    id: "runtime",
    status: process.env.NODE_ENV === "production" ? "ok" : "warn",
    detail: process.env.NODE_ENV || "undefined",
  });

  let dbOk = false;
  let dbVersion = "—";
  try {
    await prisma.$executeRawUnsafe(
      "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    const rows = await prisma.$queryRawUnsafe<{ v: string }[]>(
      "SELECT VERSION() AS v",
    );
    dbVersion = rows[0]?.v || "unknown";
    dbOk = true;
    checks.push({
      id: "database",
      status: "ok",
      detail: `${dbVersion} @ ${dbInfo.host}:${dbInfo.port}/${dbInfo.database}`,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "connection failed";
    checks.push({
      id: "database",
      status: "error",
      detail: `${dbInfo.host}:${dbInfo.port}/${dbInfo.database} — ${msg}`,
    });
  }

  checks.push({
    id: "dbUser",
    status: dbOk ? "ok" : "error",
    detail: dbInfo.user,
  });

  const uploadsRoot = path.join(process.cwd(), "uploads");
  const uploadsOk = await dirWritable(uploadsRoot);
  checks.push({
    id: "uploads",
    status: uploadsOk ? "ok" : "error",
    detail: uploadsOk ? "writable" : "not writable",
  });

  const sessionSecret = process.env.SESSION_SECRET?.trim() || "";
  checks.push({
    id: "sessionSecret",
    status:
      sessionSecret.length >= 48
        ? "ok"
        : sessionSecret.length > 0
          ? "warn"
          : "error",
    detail:
      sessionSecret.length >= 48
        ? "configured"
        : sessionSecret.length > 0
          ? `too short (${sessionSecret.length} chars, prefer 48+)`
          : "missing",
  });

  const forceHttps = process.env.FORCE_HTTPS === "true";
  checks.push({
    id: "forceHttps",
    status:
      process.env.NODE_ENV === "production" && !forceHttps ? "warn" : "ok",
    detail: forceHttps ? "on" : "off",
  });

  const smtp = smtpConfigured();
  const telegram = telegramConfigured();
  checks.push({
    id: "smtp",
    status: "ok",
    detail: smtp ? "configured" : "not configured",
  });
  checks.push({
    id: "telegram",
    status: "ok",
    detail: telegram ? "configured" : "not configured",
  });
  checks.push({
    id: "notify",
    status: smtp || telegram ? "ok" : "warn",
    detail: smtp || telegram ? "ready" : "no channel configured",
  });

  checks.push({
    id: "sso",
    status: "ok",
    detail: isSsoEnabled() ? "enabled" : "disabled",
  });

  let loginMode = "password";
  try {
    loginMode = await getAdminLoginMode();
  } catch {
    /* ignore if DB down */
  }
  checks.push({
    id: "loginMode",
    status: loginMode === "password_2fa" ? "ok" : "warn",
    detail: loginMode,
  });

  const cronSecret = process.env.CRON_SECRET?.trim() || "";
  const cronWeak =
    !cronSecret ||
    cronSecret.includes("change-me") ||
    cronSecret.includes("local-dev");
  checks.push({
    id: "cronSecret",
    status: cronWeak ? "warn" : "ok",
    detail: cronWeak ? "default/weak — rotate for production" : "configured",
  });

  const seedPass = process.env.ADMIN_SEED_PASSWORD?.trim();
  checks.push({
    id: "adminSeed",
    status: seedPass ? "warn" : "ok",
    detail: seedPass
      ? "ADMIN_SEED_* still set — remove after first setup"
      : "not set",
  });

  const trustProxy = process.env.TRUST_PROXY === "true";
  checks.push({
    id: "trustProxy",
    status: "ok",
    detail: trustProxy ? "on" : "off",
  });

  const appBase = process.env.APP_BASE_URL?.trim() || "";
  checks.push({
    id: "appBaseUrl",
    status: appBase ? "ok" : "warn",
    detail: appBase || "missing",
  });

  const backup = await getLatestBackupInfo();
  checks.push({
    id: "backup",
    status: backup.status,
    detail: backup.detail,
  });

  checks.push(await getAgentHealthCheck());

  const tables: HealthTableCount[] = [];
  if (dbOk) {
    for (const model of TABLE_MODELS) {
      try {
        tables.push({ name: model.name, count: await model.count() });
      } catch (e) {
        tables.push({
          name: model.name,
          count: null,
          error: e instanceof Error ? e.message : "count failed",
        });
      }
    }
  }

  const summary = {
    ok: checks.filter((c) => c.status === "ok").length,
    warn: checks.filter((c) => c.status === "warn").length,
    error: checks.filter((c) => c.status === "error").length,
  };

  return {
    checkedAt: new Date().toISOString(),
    checks,
    tables,
    tableExpected: TABLE_MODELS.length,
    summary,
  };
}

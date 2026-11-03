import { spawn } from "child_process";
import { createReadStream, existsSync } from "fs";
import {
  cp,
  mkdir,
  readdir,
  rm,
  stat,
  unlink,
  writeFile,
} from "fs/promises";
import path from "path";
import { Readable } from "stream";

export const BACKUP_ID_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/;

const LOCK_NAME = ".backup.lock";
const LOCK_STALE_MS = 30 * 60 * 1000;

export type BackupTrigger = "cli" | "admin" | "cron";

export type BackupRecord = {
  id: string;
  createdAt: string;
  sqlBytes: number;
  uploadsBytes: number;
  totalBytes: number;
  hasSql: boolean;
  hasUploads: boolean;
};

export type BackupResult = BackupRecord & {
  pruned: string[];
};

export function backupsRoot() {
  return path.join(process.cwd(), "backups");
}

export function isBackupId(id: string) {
  return BACKUP_ID_RE.test(id);
}

export function resolveBackupDir(id: string) {
  if (!isBackupId(id)) {
    throw new Error("Invalid backup id");
  }
  const root = path.resolve(backupsRoot());
  const full = path.resolve(root, id);
  if (!full.startsWith(root + path.sep) && full !== root) {
    throw new Error("Path traversal blocked");
  }
  return full;
}

function parseDatabaseUrl(url: string) {
  const parsed = new URL(url);
  const database = parsed.pathname.replace(/^\//, "").split("?")[0];
  return {
    database,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    host: parsed.hostname || "localhost",
    port: parsed.port || "3306",
  };
}

function resolveMysqldump() {
  const fromEnv = process.env.MYSQLDUMP_PATH?.trim();
  if (fromEnv && existsSync(fromEnv)) return fromEnv;

  const candidates = [
    "D:\\database\\bin\\mysqldump.exe",
    "C:\\Program Files\\MariaDB 11.4\\bin\\mysqldump.exe",
    "C:\\Program Files\\MariaDB 11.3\\bin\\mysqldump.exe",
    "C:\\Program Files\\MariaDB 10.11\\bin\\mysqldump.exe",
    "C:\\xampp\\mysql\\bin\\mysqldump.exe",
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return fromEnv || "mysqldump";
}

async function dirSize(dir: string): Promise<number> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    let total = 0;
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) total += await dirSize(full);
      else total += (await stat(full)).size;
    }
    return total;
  } catch {
    return 0;
  }
}

async function fileSize(filePath: string) {
  try {
    return (await stat(filePath)).size;
  } catch {
    return 0;
  }
}

function keepDays() {
  const n = Number(process.env.BACKUP_KEEP_DAYS || 14);
  if (!Number.isFinite(n) || n < 1) return 14;
  return Math.min(365, Math.floor(n));
}

async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const root = backupsRoot();
  await mkdir(root, { recursive: true });
  const lockPath = path.join(root, LOCK_NAME);

  if (existsSync(lockPath)) {
    const age = Date.now() - (await stat(lockPath)).mtimeMs;
    if (age < LOCK_STALE_MS) {
      throw new Error("A backup is already in progress");
    }
    await unlink(lockPath).catch(() => undefined);
  }

  await writeFile(lockPath, String(Date.now()), { flag: "wx" }).catch(
    async (err: NodeJS.ErrnoException) => {
      if (err.code === "EEXIST") {
        throw new Error("A backup is already in progress");
      }
      throw err;
    },
  );

  try {
    return await fn();
  } finally {
    await unlink(lockPath).catch(() => undefined);
  }
}

function dumpSql(opts: {
  mysqldump: string;
  host: string;
  port: string;
  user: string;
  password: string;
  database: string;
  sqlFile: string;
}) {
  return new Promise<void>((resolve, reject) => {
    const args = [
      `-h${opts.host}`,
      `-P${opts.port}`,
      `-u${opts.user}`,
      `-p${opts.password}`,
      "--single-transaction",
      "--routines",
      "--default-character-set=utf8mb4",
      "--skip-ssl",
      `-r${opts.sqlFile}`,
      opts.database,
    ];

    const child = spawn(opts.mysqldump, args, {
      windowsHide: true,
      stdio: ["ignore", "ignore", "pipe"],
    });

    let stderr = "";
    child.stderr?.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", (err) => {
      reject(
        new Error(
          `mysqldump failed to start (${opts.mysqldump}): ${err.message}. Set MYSQLDUMP_PATH.`,
        ),
      );
    });
    child.on("close", (code) => {
      const cleaned = stderr
        .replace(/Using a password on the command line interface can be insecure\.\s*/gi, "")
        .trim();
      if (code !== 0) {
        reject(
          new Error(cleaned || `mysqldump exited with code ${code}`),
        );
        return;
      }
      resolve();
    });
  });
}

export async function listBackups(): Promise<BackupRecord[]> {
  const root = backupsRoot();
  let names: string[] = [];
  try {
    names = await readdir(root);
  } catch {
    return [];
  }

  const records: BackupRecord[] = [];
  for (const name of names) {
    if (!isBackupId(name)) continue;
    const dir = path.join(root, name);
    const s = await stat(dir).catch(() => null);
    if (!s?.isDirectory()) continue;

    const sqlPath = path.join(dir, "snk_intranet.sql");
    const uploadsPath = path.join(dir, "uploads");
    const sqlBytes = await fileSize(sqlPath);
    const uploadsBytes = existsSync(uploadsPath)
      ? await dirSize(uploadsPath)
      : 0;
    const iso = name.replace(
      /^(\d{4}-\d{2}-\d{2}T\d{2})-(\d{2})-(\d{2})-(\d{3}Z)$/,
      "$1:$2:$3.$4",
    );

    records.push({
      id: name,
      createdAt: Number.isNaN(Date.parse(iso))
        ? s.mtime.toISOString()
        : new Date(iso).toISOString(),
      sqlBytes,
      uploadsBytes,
      totalBytes: sqlBytes + uploadsBytes,
      hasSql: sqlBytes > 0,
      hasUploads: uploadsBytes > 0,
    });
  }

  records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return records;
}

export async function pruneOldBackups(): Promise<string[]> {
  const maxAge = keepDays() * 24 * 60 * 60 * 1000;
  const cutoff = Date.now() - maxAge;
  const records = await listBackups();
  const pruned: string[] = [];
  for (const record of records) {
    const dir = resolveBackupDir(record.id);
    const mtime = (await stat(dir)).mtimeMs;
    if (mtime >= cutoff) continue;
    await rm(dir, { recursive: true, force: true });
    pruned.push(record.id);
  }
  return pruned;
}

export async function createBackup(trigger: BackupTrigger): Promise<BackupResult> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL missing");

  return withLock(async () => {
    const db = parseDatabaseUrl(url);
    const id = new Date().toISOString().replace(/[:.]/g, "-");
    const outDir = path.join(backupsRoot(), id);
    await mkdir(outDir, { recursive: true });

    const sqlFile = path.join(outDir, "snk_intranet.sql");

    try {
      await dumpSql({
        mysqldump: resolveMysqldump(),
        host: db.host,
        port: db.port,
        user: db.user,
        password: db.password,
        database: db.database,
        sqlFile,
      });

      if (!existsSync(sqlFile) || (await fileSize(sqlFile)) === 0) {
        throw new Error("mysqldump produced an empty file");
      }

      const uploads = path.join(process.cwd(), "uploads");
      if (existsSync(uploads)) {
        await cp(uploads, path.join(outDir, "uploads"), { recursive: true });
      }

      await writeFile(
        path.join(outDir, "manifest.json"),
        JSON.stringify(
          {
            id,
            trigger,
            createdAt: new Date().toISOString(),
            database: db.database,
            host: db.host,
            port: db.port,
          },
          null,
          2,
        ),
        "utf8",
      );
    } catch (err) {
      await rm(outDir, { recursive: true, force: true });
      throw err;
    }

    const pruned = await pruneOldBackups();
    const [record] = (await listBackups()).filter((b) => b.id === id);
    if (!record) {
      throw new Error("Backup finished but could not be listed");
    }
    return { ...record, pruned };
  });
}

export async function deleteBackup(id: string) {
  const dir = resolveBackupDir(id);
  if (!existsSync(dir)) throw new Error("Backup not found");
  await rm(dir, { recursive: true, force: true });
}

export async function openBackupSqlStream(id: string) {
  const dir = resolveBackupDir(id);
  const sqlFile = path.join(dir, "snk_intranet.sql");
  if (!existsSync(sqlFile)) throw new Error("SQL dump not found");
  const size = await fileSize(sqlFile);
  const nodeStream = createReadStream(sqlFile);
  return {
    size,
    filename: `snk_intranet-${id}.sql`,
    stream: Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>,
  };
}

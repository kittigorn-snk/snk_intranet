/**
 * Backup MySQL database + uploads folder.
 * Requires mysqldump on PATH (or set MYSQLDUMP_PATH).
 *
 * Usage: npm run backup
 */
import { execFileSync } from "child_process";
import { cpSync, existsSync, mkdirSync, writeFileSync } from "fs";
import path from "path";
import { config } from "dotenv";

config();

const outRoot = path.join(process.cwd(), "backups");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outDir = path.join(outRoot, stamp);
mkdirSync(outDir, { recursive: true });

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const parsed = new URL(url);
const db = parsed.pathname.replace(/^\//, "").split("?")[0];
const user = decodeURIComponent(parsed.username);
const pass = decodeURIComponent(parsed.password);
const host = parsed.hostname || "localhost";
const port = parsed.port || "3306";
const mysqldump = process.env.MYSQLDUMP_PATH || "mysqldump";
const sqlFile = path.join(outDir, `${db}.sql`);

try {
  const dump = execFileSync(
    mysqldump,
    [
      `-h${host}`,
      `-P${port}`,
      `-u${user}`,
      `-p${pass}`,
      "--single-transaction",
      "--routines",
      db,
    ],
    { encoding: "utf8" },
  );
  writeFileSync(sqlFile, dump, "utf8");
} catch (err) {
  console.error("mysqldump failed. Set MYSQLDUMP_PATH if needed.", err.message);
  process.exit(1);
}

const uploads = path.join(process.cwd(), "uploads");
if (existsSync(uploads)) {
  cpSync(uploads, path.join(outDir, "uploads"), { recursive: true });
}

console.log(`Backup written to ${outDir}`);

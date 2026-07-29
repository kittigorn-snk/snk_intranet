/**
 * Migrate snk_intranet DB: cleanse source → dump → create remote DB → import.
 *
 * Usage (PowerShell):
 *   $env:REMOTE_MYSQL_USER="root"
 *   $env:REMOTE_MYSQL_PASSWORD="YOUR_ROOT_PASSWORD"
 *   node scripts/migrate-db-to-remote.mjs
 *
 * Optional:
 *   REMOTE_HOST (default 192.168.1.235)
 *   REMOTE_PORT (default 3306)
 *   MYSQL_BIN_DIR (default D:\\database\\bin)
 *   SKIP_CLEANSE=1
 *   SKIP_ENV_UPDATE=1
 */
import { execFileSync } from "child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { config } from "dotenv";

config();

const MYSQL_BIN =
  process.env.MYSQL_BIN_DIR || "D:\\database\\bin";
const mysql = path.join(MYSQL_BIN, "mysql.exe");
const mysqldump = path.join(MYSQL_BIN, "mysqldump.exe");

for (const bin of [mysql, mysqldump]) {
  if (!existsSync(bin)) {
    console.error(`Missing ${bin}`);
    process.exit(1);
  }
}

const sourceUrl = process.env.DATABASE_URL;
if (!sourceUrl) {
  console.error("DATABASE_URL missing in .env");
  process.exit(1);
}

const source = new URL(sourceUrl);
const dbName = source.pathname.replace(/^\//, "").split("?")[0] || "snk_intranet";
const srcUser = decodeURIComponent(source.username);
const srcPass = decodeURIComponent(source.password);
const srcHost = source.hostname || "127.0.0.1";
const srcPort = source.port || "3306";

const remoteHost = process.env.REMOTE_HOST || "192.168.1.235";
const remotePort = process.env.REMOTE_PORT || "3306";
const remoteUser = process.env.REMOTE_MYSQL_USER;
const remotePass = process.env.REMOTE_MYSQL_PASSWORD;

if (!remoteUser || remotePass === undefined) {
  console.error(
    "Set REMOTE_MYSQL_USER and REMOTE_MYSQL_PASSWORD (MySQL admin on remote).",
  );
  process.exit(1);
}

const appUser = srcUser;
const appPass = srcPass;

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outDir = path.join(process.cwd(), "backups", `migrate-${stamp}`);
mkdirSync(outDir, { recursive: true });
const dumpFile = path.join(outDir, `${dbName}.sql`);

function run(bin, args, opts = {}) {
  return execFileSync(bin, args, {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    ...opts,
  });
}

function mysqlArgs(host, port, user, pass, extra = []) {
  const args = [
    `-h${host}`,
    `-P${port}`,
    `-u${user}`,
    `--protocol=TCP`,
    `--skip-ssl`,
    `--default-character-set=utf8mb4`,
    ...extra,
  ];
  if (pass !== "") args.splice(3, 0, `-p${pass}`);
  return args;
}

console.log("==> Checking source connection...");
run(
  mysql,
  mysqlArgs(srcHost, srcPort, srcUser, srcPass, [
    "-e",
    `SELECT COUNT(*) AS tables_ok FROM information_schema.tables WHERE table_schema='${dbName}';`,
    dbName,
  ]),
);

if (process.env.SKIP_CLEANSE !== "1") {
  console.log("==> Running data cleanse on source...");
  const cleanseSql = readFileSync(
    path.join(process.cwd(), "scripts", "data-cleanse-before-migrate.sql"),
    "utf8",
  );
  run(
    mysql,
    mysqlArgs(srcHost, srcPort, srcUser, srcPass, [dbName]),
    { input: cleanseSql },
  );
} else {
  console.log("==> Skipping cleanse (SKIP_CLEANSE=1)");
}

console.log("==> Dumping source database...");
const dump = run(mysqldump, [
  `-h${srcHost}`,
  `-P${srcPort}`,
  `-u${srcUser}`,
  `-p${srcPass}`,
  `--protocol=TCP`,
  `--skip-ssl`,
  `--default-character-set=utf8mb4`,
  `--single-transaction`,
  `--routines`,
  `--triggers`,
  `--set-charset`,
  `--hex-blob`,
  dbName,
]);
writeFileSync(dumpFile, dump, "utf8");
console.log(`Dump written: ${dumpFile}`);

console.log("==> Creating remote database + app user...");
const setupSql = `
CREATE DATABASE IF NOT EXISTS \`${dbName}\`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS '${appUser}'@'%' IDENTIFIED BY '${appPass.replace(/'/g, "''")}';
ALTER USER '${appUser}'@'%' IDENTIFIED BY '${appPass.replace(/'/g, "''")}';

GRANT SELECT, INSERT, UPDATE, DELETE,
      CREATE, ALTER, INDEX, DROP, REFERENCES
  ON \`${dbName}\`.*
  TO '${appUser}'@'%';

FLUSH PRIVILEGES;
`;
run(
  mysql,
  mysqlArgs(remoteHost, remotePort, remoteUser, remotePass),
  { input: setupSql },
);

console.log("==> Importing dump into remote...");
run(
  mysql,
  mysqlArgs(remoteHost, remotePort, remoteUser, remotePass, [dbName]),
  { input: dump },
);

// Linux MariaDB (lower_case_table_names=0) keeps dump table names lowercase;
// Prisma expects PascalCase model table names from Windows source dumps.
console.log("==> Normalizing table names for Prisma (PascalCase)...");
const renameSql = `
RENAME TABLE
  \`user\` TO \`User\`,
  \`admininvite\` TO \`AdminInvite\`,
  \`passwordhistory\` TO \`PasswordHistory\`,
  \`admingroup\` TO \`AdminGroup\`,
  \`admingroupmember\` TO \`AdminGroupMember\`,
  \`adminsession\` TO \`AdminSession\`,
  \`userssoidentity\` TO \`UserSsoIdentity\`,
  \`appsetting\` TO \`AppSetting\`,
  \`auditlog\` TO \`AuditLog\`,
  \`notificationdigest\` TO \`NotificationDigest\`,
  \`link\` TO \`Link\`,
  \`document\` TO \`Document\`,
  \`downloaditem\` TO \`DownloadItem\`,
  \`popup\` TO \`Popup\`,
  \`announcement\` TO \`Announcement\`,
  \`videotutorial\` TO \`VideoTutorial\`,
  \`feedback\` TO \`Feedback\`,
  \`wifirequest\` TO \`WifiRequest\`,
  \`cctvrequest\` TO \`CctvRequest\`,
  \`faqitem\` TO \`FaqItem\`,
  \`chatthread\` TO \`ChatThread\`,
  \`chatmessage\` TO \`ChatMessage\`,
  \`computerasset\` TO \`ComputerAsset\`,
  \`softwareasset\` TO \`SoftwareAsset\`,
  \`cctvcamera\` TO \`CctvCamera\`,
  \`iotdevice\` TO \`IotDevice\`;
`;
try {
  run(
    mysql,
    mysqlArgs(remoteHost, remotePort, remoteUser, remotePass, [dbName]),
    { input: renameSql },
  );
} catch (err) {
  console.warn(
    "Table rename skipped or partial (may already be PascalCase):",
    err.message?.split("\n")[0] || err,
  );
}

console.log("==> Verifying remote row counts...");
const verify = run(
  mysql,
  mysqlArgs(remoteHost, remotePort, appUser, appPass, [
    "-e",
    `SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema='${dbName}' ORDER BY table_name; SELECT COUNT(*) AS users FROM User; SELECT COUNT(*) AS migrations FROM _prisma_migrations;`,
    dbName,
  ]),
);
console.log(verify);

if (process.env.SKIP_ENV_UPDATE !== "1") {
  const envPath = path.join(process.cwd(), ".env");
  let envText = readFileSync(envPath, "utf8");
  const encodedPass = encodeURIComponent(appPass);
  const newUrl = `mysql://${appUser}:${encodedPass}@${remoteHost}:${remotePort}/${dbName}?charset=utf8mb4&collation=utf8mb4_unicode_ci&connection_limit=1&sslmode=DISABLED`;
  // MariaDB connector may not use sslmode; Prisma URL query params vary — keep charset params.
  const prismaUrl = `mysql://${appUser}:${encodedPass}@${remoteHost}:${remotePort}/${dbName}?charset=utf8mb4&collation=utf8mb4_unicode_ci&connection_limit=1`;
  if (!/^DATABASE_URL=/m.test(envText)) {
    console.error(".env missing DATABASE_URL");
    process.exit(1);
  }
  envText = envText.replace(/^DATABASE_URL=.*$/m, `DATABASE_URL="${prismaUrl}"`);
  writeFileSync(envPath, envText, "utf8");
  console.log(`==> Updated .env DATABASE_URL → ${remoteHost}:${remotePort}/${dbName}`);
  void newUrl;
} else {
  console.log("==> Skipping .env update (SKIP_ENV_UPDATE=1)");
}

console.log("Done.");

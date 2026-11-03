/**
 * Call digest + cleanup cron endpoints.
 * Schedule hourly/daily via Task Scheduler / cron.
 *
 *   set CRON_SECRET and APP_BASE_URL in .env
 *   npm run maintenance
 */
import { config } from "dotenv";

config();

const base = (process.env.APP_BASE_URL || "http://localhost:3007").replace(
  /\/$/,
  "",
);
const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error("CRON_SECRET is required");
  process.exit(1);
}

async function post(path) {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
  });
  const body = await res.text();
  console.log(path, res.status, body);
  if (!res.ok) process.exitCode = 1;
}

await post("/api/cron/digest");
await post("/api/cron/cleanup");
await post("/api/cron/health");
await post("/api/cron/backup");

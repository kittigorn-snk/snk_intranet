import "dotenv/config";

const BASE = process.env.APP_BASE_URL || "http://localhost:3007";

const publicMenus = [
  "/",
  "/links",
  "/documents",
  "/downloads",
  "/announcements",
  "/videos",
  "/wifi",
  "/cctv",
  "/feedback",
  "/faq",
  "/chat",
];

const adminMenus = [
  "/admin/login",
  "/admin/users",
  "/admin/users/new",
  "/admin/groups",
  "/admin/popups",
  "/admin/audit",
  "/admin/notifications",
  "/admin/account",
];

function parseSetCookie(res) {
  const raw = res.headers.getSetCookie?.() || [];
  if (raw.length) {
    return raw.map((c) => c.split(";")[0]).join("; ");
  }
  const single = res.headers.get("set-cookie");
  return single ? single.split(";")[0] : "";
}

async function check(path, cookie = "") {
  const res = await fetch(`${BASE}${path}`, {
    redirect: "manual",
    headers: cookie ? { cookie } : {},
  });
  const location = res.headers.get("location") || "";
  let bodyHint = "";
  if (res.status >= 500) {
    const text = await res.text().catch(() => "");
    if (text.includes("Couldn't convert data to UTF-8")) bodyHint = "UTF-8";
    else if (text.includes("PrismaClient")) bodyHint = "Prisma";
    else if (text.includes("Error")) bodyHint = "Error";
  }
  return {
    path,
    status: res.status,
    location: location.replace(BASE, ""),
    ok: res.status >= 200 && res.status < 400,
    bodyHint,
  };
}

async function login() {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: process.env.ADMIN_SEED_USERNAME || "man",
      password: process.env.ADMIN_SEED_PASSWORD || "Man2123@",
    }),
  });
  const data = await res.json().catch(() => ({}));
  const cookie = parseSetCookie(res);
  return { ok: res.ok, status: res.status, cookie, data };
}

const results = [];

console.log(`Checking ${BASE}\n`);

for (const path of publicMenus) {
  results.push({ section: "public", ...(await check(path)) });
}

const auth = await login();
console.log(
  `Login: ${auth.ok ? "OK" : "FAIL"} (${auth.status}) needs2fa=${!!auth.data?.needs2fa}\n`,
);

if (!auth.ok || !auth.cookie) {
  console.log("Cannot check admin menus without session.\n");
} else {
  for (const path of adminMenus) {
    results.push({
      section: "admin",
      ...(await check(path, auth.cookie)),
    });
  }
}

const failed = results.filter((r) => !r.ok || r.status >= 400);
for (const r of results) {
  const mark = r.ok && r.status < 400 ? "OK " : "FAIL";
  const extra = [
    r.status,
    r.location ? `→ ${r.location}` : "",
    r.bodyHint,
  ]
    .filter(Boolean)
    .join(" ");
  console.log(`${mark}  [${r.section}] ${r.path}  ${extra}`);
}

console.log(
  `\nSummary: ${results.length - failed.length}/${results.length} OK, ${failed.length} FAIL`,
);
process.exit(failed.length ? 1 : 0);

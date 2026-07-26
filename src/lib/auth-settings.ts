import { prisma } from "@/lib/db";

export const ADMIN_LOGIN_MODES = ["password", "password_2fa"] as const;
export type AdminLoginMode = (typeof ADMIN_LOGIN_MODES)[number];

const KEY = "admin_login_mode";
const DEFAULT_MODE: AdminLoginMode = "password";

export function isAdminLoginMode(value: unknown): value is AdminLoginMode {
  return (
    typeof value === "string" &&
    (ADMIN_LOGIN_MODES as readonly string[]).includes(value)
  );
}

export function isPrivilegedAdminRole(role: string) {
  return role === "admin" || role === "superadmin";
}

export async function getAdminLoginMode(): Promise<AdminLoginMode> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (row && isAdminLoginMode(row.value)) return row.value;
  return DEFAULT_MODE;
}

export async function setAdminLoginMode(mode: AdminLoginMode) {
  await prisma.appSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: mode },
    update: { value: mode },
  });
  return mode;
}

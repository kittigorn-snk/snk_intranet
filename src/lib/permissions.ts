export const STAFF_ROLES = [
  "superadmin",
  "admin",
  "it",
  "hr",
  "security",
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export type Permission =
  | "users.manage"
  | "audit.read"
  | "content.links"
  | "content.documents"
  | "content.downloads"
  | "content.videos"
  | "content.announcements"
  | "content.faq"
  | "content.popups"
  | "requests.wifi"
  | "requests.cctv"
  | "requests.feedback"
  | "chat.manage"
  | "notify.settings"
  | "account.self"
  | "inventory.computers"
  | "inventory.software"
  | "inventory.cctv"
  | "inventory.iot";

export const ALL_PERMISSIONS: Permission[] = [
  "users.manage",
  "audit.read",
  "content.links",
  "content.documents",
  "content.downloads",
  "content.videos",
  "content.announcements",
  "content.faq",
  "content.popups",
  "requests.wifi",
  "requests.cctv",
  "requests.feedback",
  "chat.manage",
  "notify.settings",
  "account.self",
  "inventory.computers",
  "inventory.software",
  "inventory.cctv",
  "inventory.iot",
];

const ROLE_PERMISSIONS: Record<StaffRole, Permission[]> = {
  superadmin: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
  it: [
    "content.links",
    "content.documents",
    "content.downloads",
    "content.videos",
    "content.faq",
    "content.popups",
    "requests.wifi",
    "chat.manage",
    "notify.settings",
    "account.self",
    "inventory.computers",
    "inventory.software",
    "inventory.cctv",
    "inventory.iot",
  ],
  hr: [
    "content.announcements",
    "content.popups",
    "requests.feedback",
    "requests.wifi",
    "notify.settings",
    "account.self",
  ],
  security: [
    "requests.cctv",
    "requests.wifi",
    "audit.read",
    "notify.settings",
    "account.self",
    "inventory.cctv",
  ],
};

export function isStaffRole(role: string): role is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(role);
}

export function isPermission(value: string): value is Permission {
  return (ALL_PERMISSIONS as readonly string[]).includes(value);
}

export function parseExtraPermissions(raw: string | null | undefined): Permission[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p): p is Permission => typeof p === "string" && isPermission(p));
  } catch {
    return [];
  }
}

export function serializeExtraPermissions(perms: Permission[]) {
  const unique = [...new Set(perms.filter(isPermission))];
  return unique.length ? JSON.stringify(unique) : null;
}

export function permissionsForRole(role: string): Permission[] {
  if (!isStaffRole(role)) return [];
  return ROLE_PERMISSIONS[role];
}

export function permissionsForUser(user: {
  role: string;
  extraPermissions?: string | null;
}): Permission[] {
  const base = permissionsForRole(user.role);
  const extra = parseExtraPermissions(user.extraPermissions);
  return [...new Set([...base, ...extra])];
}

export function hasPermission(
  roleOrUser: string | { role: string; extraPermissions?: string | null },
  permission: Permission,
) {
  if (typeof roleOrUser === "string") {
    if (!isStaffRole(roleOrUser)) return false;
    return ROLE_PERMISSIONS[roleOrUser].includes(permission);
  }
  return permissionsForUser(roleOrUser).includes(permission);
}

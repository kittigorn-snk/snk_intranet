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
  | "account.self";

const ALL: Permission[] = [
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
];

const ROLE_PERMISSIONS: Record<StaffRole, Permission[]> = {
  superadmin: ALL,
  admin: ALL,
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
  ],
};

export function isStaffRole(role: string): role is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(role);
}

export function hasPermission(role: string, permission: Permission) {
  if (!isStaffRole(role)) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function permissionsForRole(role: string): Permission[] {
  if (!isStaffRole(role)) return [];
  return ROLE_PERMISSIONS[role];
}

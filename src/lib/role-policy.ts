import {
  isPermission,
  isStaffRole,
  type Permission,
  type StaffRole,
} from "@/lib/permissions";

/** Privileged roles that only superadmin may assign or manage. */
const PRIVILEGED_ROLES: StaffRole[] = ["superadmin", "admin"];

/**
 * Role assignment hierarchy:
 * - superadmin → any staff role
 * - admin → it / hr / security only
 * - others → cannot assign roles
 */
export function canAssignRole(actorRole: string, targetRole: string) {
  if (!isStaffRole(targetRole)) return false;
  if (actorRole === "superadmin") return true;
  if (actorRole === "admin") {
    return targetRole === "it" || targetRole === "hr" || targetRole === "security";
  }
  return false;
}

export function canManageUser(
  actorRole: string,
  targetRole: string,
  actorId: string,
  targetId: string,
) {
  if (actorId === targetId) return true;
  if (actorRole === "superadmin") return true;
  if (PRIVILEGED_ROLES.includes(targetRole as StaffRole)) {
    return false;
  }
  return actorRole === "admin";
}

export function assignableRoles(actorRole: string): StaffRole[] {
  if (actorRole === "superadmin") {
    return ["superadmin", "admin", "it", "hr", "security"];
  }
  if (actorRole === "admin") {
    return ["it", "hr", "security"];
  }
  return [];
}

/** Permissions that escalate identity / admin control — superadmin only. */
const SUPERADMIN_ONLY_PERMISSIONS: Permission[] = [
  "users.manage",
  "audit.read",
];

export function canGrantExtraPermissions(
  actorRole: string,
  permissions: Permission[],
) {
  if (!permissions.every(isPermission)) return false;
  if (actorRole === "superadmin") return true;
  if (actorRole !== "admin") return false;
  return permissions.every((p) => !SUPERADMIN_ONLY_PERMISSIONS.includes(p));
}

export function grantableExtraPermissions(actorRole: string): Permission[] {
  const all: Permission[] = [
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
    "inventory.computers",
    "inventory.software",
    "inventory.cctv",
    "inventory.iot",
  ];
  return all.filter((p) => canGrantExtraPermissions(actorRole, [p]));
}

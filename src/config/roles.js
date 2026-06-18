/**
 * Roles & permissions for the Goat Farm system.
 *
 * 4 core roles + 1 optional (vet). Extra capabilities (e.g. Accountant,
 * Sales Executive) are expressed as *permissions* layered on top of a base
 * role — no new role type needed. An Owner can grant a Manager extra
 * permissions, or restrict a Worker, without a rebuild.
 */

export const ROLES = Object.freeze({
  OWNER: "owner", // Owner / Admin — everything
  MANAGER: "manager", // Daily ops, records, billing — no system settings
  WORKER: "worker", // Field tasks, QR scan, photo proof
  CLIENT: "client", // Ad Pali client — sees only their own goats + bills
  VET: "vet", // Optional — diagnosis, vaccination, deworming
});

export const ROLE_VALUES = Object.values(ROLES);

/**
 * Permission keys — fine-grained capabilities checked by `requirePermission`.
 * A role's default permissions are below; an Owner can override per-user via
 * `user.permissions` (additive) and `user.deniedPermissions` (subtractive).
 */
export const PERMISSIONS = Object.freeze({
  MANAGE_USERS: "manage_users",
  MANAGE_SETTINGS: "manage_settings",
  MANAGE_GOATS: "manage_goats",
  VIEW_GOATS: "view_goats",
  MANAGE_TASKS: "manage_tasks",
  COMPLETE_TASKS: "complete_tasks",
  APPROVE_TASKS: "approve_tasks",
  MANAGE_HEALTH: "manage_health",
  MANAGE_INVENTORY: "manage_inventory",
  MANAGE_STAFF: "manage_staff",
  MANAGE_BILLING: "manage_billing",
  MANAGE_SALES: "manage_sales",
  MANAGE_FINANCE: "manage_finance",
  VIEW_REPORTS: "view_reports",
  MANAGE_DOCUMENTS: "manage_documents",
  VIEW_OWN_PORTAL: "view_own_portal", // client portal access
});

const P = PERMISSIONS;

export const DEFAULT_PERMISSIONS = Object.freeze({
  [ROLES.OWNER]: Object.values(P), // everything
  [ROLES.MANAGER]: [
    P.MANAGE_GOATS,
    P.VIEW_GOATS,
    P.MANAGE_TASKS,
    P.APPROVE_TASKS,
    P.MANAGE_HEALTH,
    P.MANAGE_INVENTORY,
    P.MANAGE_STAFF,
    P.MANAGE_BILLING,
    P.MANAGE_SALES,
    P.MANAGE_FINANCE,
    P.VIEW_REPORTS,
    P.MANAGE_DOCUMENTS,
    P.MANAGE_USERS, // can manage workers/clients, not settings
  ],
  [ROLES.WORKER]: [P.VIEW_GOATS, P.COMPLETE_TASKS],
  [ROLES.CLIENT]: [P.VIEW_OWN_PORTAL],
  [ROLES.VET]: [P.VIEW_GOATS, P.MANAGE_HEALTH],
});

/**
 * Resolves the effective permission set for a user document:
 * role defaults + explicit grants − explicit denials.
 */
export function resolvePermissions(user) {
  const base = DEFAULT_PERMISSIONS[user.role] || [];
  const granted = Array.isArray(user.permissions) ? user.permissions : [];
  const denied = new Set(
    Array.isArray(user.deniedPermissions) ? user.deniedPermissions : [],
  );
  const set = new Set([...base, ...granted]);
  for (const d of denied) set.delete(d);
  return [...set];
}

export function userHasPermission(user, permission) {
  if (!user) return false;
  if (user.role === ROLES.OWNER) return true;
  return resolvePermissions(user).includes(permission);
}

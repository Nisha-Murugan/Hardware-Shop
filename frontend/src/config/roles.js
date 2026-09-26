// ============================================================================
// Centralized Roles Configuration (RBAC)
// ----------------------------------------------------------------------------
// The four organization roles used across the app. This file is the single
// source of truth for role names, labels, and display styles.
//
// NOTE: Module-wise permissions / access topics are intentionally NOT defined
// yet. We will add them here later (see the reserved block at the bottom).
// ============================================================================

export const ROLES = Object.freeze({
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  SALESMAN: 'SALESMAN',
  PURCHASE: 'PURCHASE'
});

// Flat list of every valid role (useful for "allow all roles" guards)
export const ALL_ROLES = Object.freeze(Object.values(ROLES));

// Safe default role (used when a user has no role assigned yet)
export const DEFAULT_ROLE = ROLES.SALESMAN;

// Human-friendly labels for the UI
// NOTE: the stored role VALUE stays 'OWNER' (database enum + permission
// checks), only the human-readable name shown in the UI is "Managing Director".
export const ROLE_LABELS = Object.freeze({
  [ROLES.OWNER]: 'Managing Director',
  [ROLES.ADMIN]: 'Admin',
  [ROLES.SALESMAN]: 'Salesman',
  [ROLES.PURCHASE]: 'Purchase'
});

// Badge styles for showing the role chip in the UI (kept centralized)
// Badge styles for showing the role chip in the UI (kept centralized).
// Kept in the amber/orange family so it matches the login page theme.
export const ROLE_BADGE_STYLES = Object.freeze({
  [ROLES.OWNER]: 'bg-amber-100 text-amber-800',
  [ROLES.ADMIN]: 'bg-orange-100 text-orange-800',
  [ROLES.SALESMAN]: 'bg-amber-50 text-amber-700',
  [ROLES.PURCHASE]: 'bg-orange-50 text-orange-700'
});

// Coerce an arbitrary value into one of the valid roles (falls back to DEFAULT_ROLE)
export function normalizeRole(role) {
  return ALL_ROLES.includes(role) ? role : DEFAULT_ROLE;
}

// ----------------------------------------------------------------------------
// MODULE PERMISSIONS / ACCESS
// ----------------------------------------------------------------------------
// Role-based access for each module in the application.
export const MODULE_PERMISSIONS = Object.freeze({
  [ROLES.OWNER]:   ['products:*', 'sales:*', 'purchases:*', 'suppliers:*', 'users:*', 'masters:*'],
  [ROLES.ADMIN]:   ['products:*', 'sales:*', 'purchases:*', 'suppliers:*', 'masters:*'],
  [ROLES.SALESMAN]:['sales:*', 'dashboard:*'],
  [ROLES.PURCHASE]:['purchases:*', 'suppliers:*', 'dashboard:*']
});

// Check if a role can access a specific module
export function canAccess(role, module) {
  const perms = MODULE_PERMISSIONS[role];
  if (!perms) return false;
  return perms.some(p => p === `${module}:*` || p === module);
}
// ----------------------------------------------------------------------------
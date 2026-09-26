// ============================================================================
// RoleGuard — authorization gate (RBAC)
// ----------------------------------------------------------------------------
// Restricts access to a route based on the logged-in user's role.
//
//   <RoleGuard allowedRoles={[ROLES.OWNER, ROLES.ADMIN]}>
//     <AdminPanel />
//   </RoleGuard>
//
// If `allowedRoles` is omitted, every role is allowed (useful while module
// permissions are still being decided). A custom `fallback` element can be
// passed instead of the default "Access Denied" panel.
// ============================================================================
import { ALL_ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function RoleGuard({ allowedRoles = ALL_ROLES, children, fallback }) {
  const { role, hasRole } = useAuth();

  if (hasRole(...allowedRoles)) {
    return children;
  }

  if (fallback) {
    return fallback;
  }

  return (
    <div className="flex min-h-full items-center justify-center p-8">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl">
          🔒
        </div>
        <h2 className="text-xl font-bold text-slate-800">Access Denied</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Your role ({role || 'Unknown'}) does not have permission to view this page. Module-level
          permissions have not been configured yet, so this guard is ready to be wired up when the
          access topics are decided.
        </p>
      </div>
    </div>
  );
}

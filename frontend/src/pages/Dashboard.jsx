import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../config/roles';

function Dashboard() {
  const { user, role } = useAuth();
  const userUsername = user?.username || user?.name || '';
  const roleLabel = role ? ROLE_LABELS[role] || role : '';

  return (
    <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-amber-600 to-orange-600 p-8 text-white shadow-[0_10px_30px_rgba(217,119,6,0.35)]">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-xl font-bold backdrop-blur-sm">
          {userUsername ? userUsername.charAt(0).toUpperCase() : 'A'}
        </div>
        <div>
          <p className="mt-1 text-sm text-amber-100">
            Signed in as {userUsername || 'user'} with the {roleLabel || role} role.
          </p>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;

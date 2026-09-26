// ============================================================================
// ProtectedRoute — authentication gate
// ----------------------------------------------------------------------------
// Redirects unauthenticated users to the login page. Wrap any route that
// requires a logged-in session:
//   <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
// ============================================================================
import { FiLoader } from 'react-icons/fi';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  // While we rehydrate an existing session, show a lightweight loader
  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-amber-50">
        <div className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-600 shadow-sm">
          <FiLoader className="animate-spin text-lg text-amber-600" />
          Restoring session...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}

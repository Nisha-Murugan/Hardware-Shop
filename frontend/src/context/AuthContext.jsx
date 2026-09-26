import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { normalizeRole } from '../config/roles';
import {
  fetchCurrentUser,
  loginUser,
  persistSession,
  removeSession,
  restoreSession
} from '../services/authService';

// Context is internal; consumers should use the `useAuth` hook instead.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const initial = restoreSession();
  const [token, setToken] = useState(initial.token);
  const [user, setUser] = useState(
    initial.user ? { ...initial.user, role: normalizeRole(initial.user.role) } : null
  );
  const [loading, setLoading] = useState(false);

  // Rehydrate a session that has a token but no stored user (e.g. created by
  // an older version of the app) by asking the backend for the user + role.
  useEffect(() => {
    let cancelled = false;

    if (token && !user) {
      setLoading(true);
      fetchCurrentUser(token)
        .then((fetched) => {
          if (cancelled) return;
          const authUser = { ...fetched, role: normalizeRole(fetched.role) };
          setUser(authUser);
          persistSession(token, authUser);
        })
        .catch(() => {
          if (!cancelled) {
            removeSession();
            setToken(null);
            setUser(null);
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const login = useCallback(async (username, password) => {
    setLoading(true);
    try {
      const data = await loginUser({ username, password });
      const authUser = {
        id: data.user?.id,
        name: data.user?.name,
        username: data.user?.username || data.user?.name,
        email: data.user?.email || null,
        role: normalizeRole(data.user?.role)
      };
      persistSession(data.token, authUser);
      setToken(data.token);
      setUser(authUser);
      return authUser;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    removeSession();
    setToken(null);
    setUser(null);
  }, []);

  // True if the current user's role matches any of the given roles
  const hasRole = useCallback((...roles) => Boolean(user && roles.includes(user.role)), [user]);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(token && user),
      role: user?.role ?? null,
      login,
      logout,
      hasRole
    }),
    [user, token, loading, login, logout, hasRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook that consumes the auth context (must live inside <AuthProvider>)
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an <AuthProvider>');
  }
  return context;
}

export default AuthContext;

/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import api, { getStoredToken, setStoredToken } from '../services/api';

const AuthContext = createContext(null);

export function decodeJwtPayload(token) {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    const payload = JSON.parse(json);
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    const stored = getStoredToken();
    return decodeJwtPayload(stored) ? stored : null;
  });
  const [user, setUser] = useState(() => {
    const stored = getStoredToken();
    const decoded = decodeJwtPayload(stored);
    if (!decoded) return null;
    return {
      id: Number(decoded.sub),
      email: decoded.email,
      role: decoded.role,
      full_name: decoded.email,
    };
  });
  const [loading, setLoading] = useState(Boolean(token));

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;
    if (!token) {
      setStoredToken(null);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    api
      .get('/auth/me')
      .then((res) => {
        if (active) {
          setUser(res.data);
        }
      })
      .catch(() => {
        if (active) {
          logout();
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token, logout]);

  const applyAuthSession = useCallback((authData) => {
    setStoredToken(authData.access_token);
    setToken(authData.access_token);
    setUser(authData.user);
  }, []);

  const login = useCallback(
    async (email, password) => {
      const res = await api.post('/auth/login', { email, password });
      applyAuthSession(res.data);
      return res.data.user;
    },
    [applyAuthSession]
  );

  const register = useCallback(
    async ({ email, password, full_name, role }) => {
      const res = await api.post('/auth/register', { email, password, full_name, role });
      applyAuthSession(res.data);
      return res.data.user;
    },
    [applyAuthSession]
  );

  const decodedRole = useMemo(() => {
    if (user?.role) return user.role;
    return decodeJwtPayload(token)?.role || null;
  }, [user, token]);

  const value = useMemo(
    () => ({
      token,
      user,
      role: decodedRole,
      isAuthenticated: Boolean(token && decodedRole),
      loading,
      login,
      register,
      logout,
    }),
    [token, user, decodedRole, loading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé à l’intérieur de AuthProvider.');
  }
  return ctx;
}

export function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
        <h2 className="text-lg font-semibold text-rose-900">Accès non autorisé</h2>
        <p className="mt-2 text-sm text-rose-700">
          Votre rôle ({role}) ne permet pas d&apos;accéder à cette page.
        </p>
      </div>
    );
  }

  return children;
}

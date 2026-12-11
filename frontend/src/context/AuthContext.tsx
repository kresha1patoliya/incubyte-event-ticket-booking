import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  loginUser,
  registerUser,
  setUnauthorizedHandler,
} from '../services/apiClient';
import type { PublicUser } from '../types/api';
import { AuthContext } from './authContextDef';

const TOKEN_STORAGE_KEY = 'etb_auth_token';
const USER_STORAGE_KEY = 'etb_auth_user';

function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return true;
    }
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64)) as { exp?: number };
    if (typeof payload.exp !== 'number') {
      return false;
    }
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function readStoredSession(): { token: string | null; user: PublicUser | null } {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const rawUser = localStorage.getItem(USER_STORAGE_KEY);

  if (!token || !rawUser || isTokenExpired(token)) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    return { token: null, user: null };
  }

  try {
    const user = JSON.parse(rawUser) as PublicUser;
    return { token, user };
  } catch {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => readStoredSession(), []);
  const [token, setToken] = useState<string | null>(initial.token);
  const [user, setUser] = useState<PublicUser | null>(initial.user);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const persistSession = useCallback((nextToken: string, nextUser: PublicUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    setAuthNotice(null);
  }, []);

  const logout = useCallback((notice?: string) => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setAuthNotice(notice ?? null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout('Your session has expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await loginUser({ email, password });
      persistSession(response.token, response.user);
    },
    [persistSession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const response = await registerUser({ name, email, password });
      persistSession(response.token, response.user);
    },
    [persistSession],
  );

  const clearAuthNotice = useCallback(() => setAuthNotice(null), []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.role === 'ADMIN',
      authNotice,
      clearAuthNotice,
      login,
      register,
      logout,
    }),
    [user, token, authNotice, clearAuthNotice, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

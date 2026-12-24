import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import api from '../services/api';
import type { Role, User } from '../types';

export const homeFor = (role: Role): string => {
  if (role === 'ADMIN') return '/dashboard';
  if (role === 'MANAGER') return '/approvals';
  return '/collect';
};

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  login: (loginId: string, password: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const readStoredUser = (): User | null => {
  try {
    const raw = localStorage.getItem('cash_user');
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readStoredUser);
  const [ready, setReady] = useState(false);

  // Re-validate the stored token on first load; the API's 401 handler clears
  // it automatically if it has expired.
  useEffect(() => {
    if (!localStorage.getItem('cash_token')) {
      setUser(null);
      setReady(true);
      return;
    }
    api
      .get<User>('/api/auth/me')
      .then((res) => {
        setUser(res.data);
        localStorage.setItem('cash_user', JSON.stringify(res.data));
      })
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []);

  const login = useCallback(async (loginId: string, password: string): Promise<User> => {
    const res = await api.post('/api/auth/login', { login_id: loginId.trim().toLowerCase(), password });
    const { access_token, user: logged } = res.data;
    localStorage.setItem('cash_token', access_token);
    localStorage.setItem('cash_user', JSON.stringify(logged));
    setUser(logged);
    return logged;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('cash_token');
    localStorage.removeItem('cash_user');
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, login, logout }), [user, ready, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import type { User } from '../types.ts';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  hasUsers: boolean | null;
  authRequired: boolean;
  googleOAuthEnabled: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    company?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasUsers, setHasUsers] = useState<boolean | null>(null);
  const [authRequired, setAuthRequired] = useState<boolean>(true);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState<boolean>(false);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: User; token: string; authRequired?: boolean }>(
        '/api/auth/me'
      );
      setAuthToken(res.token);
      setUser(res.user);
      if (typeof res.authRequired === 'boolean') {
        setAuthRequired(res.authRequired);
      }
    } catch {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [meResult, setupResult] = await Promise.allSettled([
          apiRequest<{ user: User; token: string; authRequired?: boolean }>('/api/auth/me'),
          apiRequest<{ hasUsers: boolean; authRequired?: boolean; googleOAuthEnabled?: boolean }>(
            '/api/auth/setup-status'
          ),
        ]);
        if (!mounted) return;

        if (setupResult.status === 'fulfilled') {
          setHasUsers(setupResult.value.hasUsers);
          if (typeof setupResult.value.authRequired === 'boolean') {
            setAuthRequired(setupResult.value.authRequired);
          }
          if (typeof setupResult.value.googleOAuthEnabled === 'boolean') {
            setGoogleOAuthEnabled(setupResult.value.googleOAuthEnabled);
          }
        }

        if (meResult.status === 'fulfilled') {
          setAuthToken(meResult.value.token);
          setUser(meResult.value.user);
          if (typeof meResult.value.authRequired === 'boolean') {
            setAuthRequired(meResult.value.authRequired);
          }
        } else {
          setAuthToken(null);
          setUser(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    setHasUsers(true);
    return res.user;
  }, []);

  const register = useCallback(
    async (payload: { email: string; password: string; fullName: string; company?: string }) => {
      const res = await apiRequest<{ user: User; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setHasUsers(true);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    if (!authRequired) return;
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, [authRequired]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        hasUsers,
        authRequired,
        googleOAuthEnabled,
        login,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}

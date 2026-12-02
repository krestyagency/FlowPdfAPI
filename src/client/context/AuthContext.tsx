import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import type { User } from '../types.ts';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  hasUsers: boolean | null;
  previewOpenAccess: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    company?: string;
  }) => Promise<User>;
  enterDemoMode: () => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasUsers, setHasUsers] = useState<boolean | null>(null);
  const [previewOpenAccess, setPreviewOpenAccess] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: User; token: string }>('/api/auth/me');
      setAuthToken(res.token);
      setUser(res.user);
    } catch {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  const enterDemoMode = useCallback(async () => {
    const res = await apiRequest<{ user: User; token: string }>('/api/auth/demo-session', {
      method: 'POST',
    });
    setAuthToken(res.token);
    setUser(res.user);
    setHasUsers(true);
    return res.user;
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [meResult, setupResult] = await Promise.allSettled([
          apiRequest<{ user: User; token: string }>('/api/auth/me'),
          apiRequest<{ hasUsers: boolean; previewOpenAccess?: boolean }>('/api/auth/setup-status'),
        ]);
        if (!mounted) return;

        const isPreviewOpen =
          setupResult.status === 'fulfilled' && Boolean(setupResult.value.previewOpenAccess);
        setPreviewOpenAccess(isPreviewOpen);

        if (setupResult.status === 'fulfilled') {
          setHasUsers(setupResult.value.hasUsers);
        }

        if (meResult.status === 'fulfilled') {
          setAuthToken(meResult.value.token);
          setUser(meResult.value.user);
        } else if (isPreviewOpen) {
          try {
            const demo = await apiRequest<{ user: User; token: string }>('/api/auth/demo-session', {
              method: 'POST',
            });
            if (!mounted) return;
            setAuthToken(demo.token);
            setUser(demo.user);
            setHasUsers(true);
          } catch {
            setAuthToken(null);
            setUser(null);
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
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        hasUsers,
        previewOpenAccess,
        login,
        register,
        enterDemoMode,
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

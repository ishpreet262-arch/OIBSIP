import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setApiAccessToken } from '../services/api';
import type { User, UserAddress } from '../types';

interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<{ user: User; message: string }>;
  adminLogin: (email: string, password: string) => Promise<User>;
  bootstrapAdmin: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (payload: { fullName?: string; phone?: string; address?: UserAddress }) => Promise<User>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((token: string | null, nextUser: User | null) => {
    setApiAccessToken(token);
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await api.get('/auth/session');
      applySession(res.data.accessToken || null, res.data.user || null);
    } catch {
      applySession(null, null);
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post('/auth/login', { email, password });
      applySession(res.data.accessToken, res.data.user);
      return res.data.user as User;
    },
    [applySession]
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const res = await api.post('/auth/register', payload);
      applySession(res.data.accessToken, res.data.user);
      return { user: res.data.user as User, message: res.data.message as string };
    },
    [applySession]
  );

  const adminLogin = useCallback(
    async (email: string, password: string) => {
      const res = await api.post('/admin/login', { email, password });
      applySession(res.data.accessToken, res.data.user);
      return res.data.user as User;
    },
    [applySession]
  );

  const bootstrapAdmin = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
      confirmPassword: string;
    }) => {
      const res = await api.post('/admin/bootstrap', payload);
      applySession(res.data.accessToken, res.data.user);
      return res.data.user as User;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      applySession(null, null);
    }
  }, [applySession]);

  const updateProfile = useCallback(
    async (payload: { fullName?: string; phone?: string; address?: UserAddress }) => {
      const res = await api.patch('/auth/profile', payload);
      setUser(res.data.user);
      return res.data.user as User;
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        loading,
        login,
        register,
        adminLogin,
        bootstrapAdmin,
        logout,
        updateProfile,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

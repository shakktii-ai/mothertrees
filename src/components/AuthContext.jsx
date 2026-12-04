'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { cacheReferenceData, getCachedReferenceData } from '@/lib/offlineQueue';

const AuthContext = createContext({
  user: null,
  thresholds: null,
  loading: true,
  refreshUser: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [thresholds, setThresholds] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
        setThresholds(data.thresholds || null);
        if (data.user) {
          cacheReferenceData('current_user', data.user).catch(() => {});
          cacheReferenceData('thresholds', data.thresholds).catch(() => {});
        }
      } else {
        setUser(null);
      }
    } catch {
      // Offline cold-start fallback: restore last authenticated user & rules from IndexedDB
      try {
        const [cachedUser, cachedThresholds] = await Promise.all([
          getCachedReferenceData('current_user'),
          getCachedReferenceData('thresholds'),
        ]);
        if (cachedUser) setUser(cachedUser);
        if (cachedThresholds) setThresholds(cachedThresholds);
      } catch {
        // ignore
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore offline
    }
    cacheReferenceData('current_user', null).catch(() => {});
    setUser(null);
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ user, thresholds, loading, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

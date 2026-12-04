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

  const restoreFromIndexedDb = useCallback(async () => {
    try {
      const [cachedUser, cachedThresholds] = await Promise.all([
        getCachedReferenceData('current_user'),
        getCachedReferenceData('thresholds'),
      ]);
      if (cachedUser) setUser(cachedUser);
      if (cachedThresholds) setThresholds(cachedThresholds);
      return Boolean(cachedUser);
    } catch {
      return false;
    }
  }, []);

  const refreshUser = useCallback(async () => {
    // Hydrate cached user immediately so UI renders in <50ms while /api/auth/me validates in background
    const hadCached = await restoreFromIndexedDb();
    if (hadCached) {
      setLoading(false);
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
        setThresholds(data.thresholds || null);
        if (data.user) {
          cacheReferenceData('current_user', data.user).catch(() => {});
          cacheReferenceData('thresholds', data.thresholds).catch(() => {});
        } else {
          cacheReferenceData('current_user', null).catch(() => {});
        }
      } else if (res.status === 401 || res.status === 403) {
        setUser(null);
        cacheReferenceData('current_user', null).catch(() => {});
      } else {
        await restoreFromIndexedDb();
      }
    } catch {
      await restoreFromIndexedDb();
    } finally {
      setLoading(false);
    }
  }, [restoreFromIndexedDb]);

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

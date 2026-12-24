import { useEffect, useRef, useState } from 'react';
import { profileApi } from '@/api';
import { useThemeStore } from '@/hooks/useTheme';
import {
  clearDemoSession,
  getDemoSession,
  subscribeDemoSession,
  type StoredDemoSession,
} from '@/lib/demoSession';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';

export function useAuthBootstrap() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const { user, setUser } = useAppStore();
  const syncSystemTheme = useThemeStore((s) => s.syncSystemTheme);
  const hasRealSessionRef = useRef(false);
  const demoExpiryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => syncSystemTheme();
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [syncSystemTheme]);

  useEffect(() => {
    let mounted = true;

    const clearDemoExpiryTimer = () => {
      if (demoExpiryTimerRef.current !== null) {
        window.clearTimeout(demoExpiryTimerRef.current);
        demoExpiryTimerRef.current = null;
      }
    };

    const scheduleDemoExpiry = (expiresAt: string) => {
      clearDemoExpiryTimer();
      const remainingMs = Date.parse(expiresAt) - Date.now();
      if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
        clearDemoSession();
        return;
      }
      demoExpiryTimerRef.current = window.setTimeout(() => {
        clearDemoSession();
      }, remainingMs);
    };

    const hydrateDemo = async (demoSession: StoredDemoSession) => {
      scheduleDemoExpiry(demoSession.expiresAt);
      try {
        const demoUser = await profileApi.hydrateFromDemoToken();
        if (!mounted || hasRealSessionRef.current) return;
        setUser(demoUser);
        setIsAuthenticated(true);
      } catch {
        clearDemoSession();
        if (!mounted || hasRealSessionRef.current) return;
        setUser(null);
        setIsAuthenticated(false);
      }
    };

    const hydrate = async (
      session: Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session'],
    ) => {
      if (!session?.user) {
        hasRealSessionRef.current = false;
        const activeDemo = getDemoSession();
        if (activeDemo) {
          await hydrateDemo(activeDemo);
          return;
        }
        clearDemoExpiryTimer();
        if (!mounted) return;
        setIsAuthenticated(false);
        setUser(null);
        return;
      }

      // Real Supabase session always takes precedence over any stored demo token.
      hasRealSessionRef.current = true;
      clearDemoExpiryTimer();
      clearDemoSession();

      const hydratedUser = await profileApi.hydrateFromSession(session);
      if (!mounted) return;
      setUser(hydratedUser);
      setIsAuthenticated(true);
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        void hydrate(session);
      } else {
        const activeDemo = getDemoSession();
        if (activeDemo) {
          void hydrateDemo(activeDemo);
        } else if (mounted) {
          setIsAuthenticated(false);
        }
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      void hydrate(session);
    });

    const unsubscribeDemo = subscribeDemoSession((nextDemo) => {
      if (hasRealSessionRef.current) return;
      if (nextDemo) {
        if (mounted) {
          setIsAuthenticated(null);
        }
        void hydrateDemo(nextDemo);
      } else {
        clearDemoExpiryTimer();
        if (!mounted) return;
        setUser(null);
        setIsAuthenticated(false);
      }
    });

    return () => {
      mounted = false;
      clearDemoExpiryTimer();
      subscription.unsubscribe();
      unsubscribeDemo();
    };
  }, [setUser]);

  return {
    user,
    isAuthenticated,
    isPasswordRecovery,
    clearPasswordRecovery: () => setIsPasswordRecovery(false),
    setIsAuthenticated,
    logout: async () => {
      hasRealSessionRef.current = false;
      clearDemoSession();
      await supabase.auth.signOut().catch(() => {});
      setIsPasswordRecovery(false);
      setIsAuthenticated(false);
      setUser(null);
    },
  };
}

import { useEffect, useRef, useState } from 'react';
import { profileApi } from '@/api';
import { useThemeStore } from '@/hooks/useTheme';
import {
  clearDemoSession,
  getDemoSession,
  subscribeDemoSession,
  type StoredDemoSession,
} from '@/lib/demoSession';
import { resetWorkspaceCache } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';

export function useAuthBootstrap() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const { user, setUser } = useAppStore();
  const syncSystemTheme = useThemeStore((s) => s.syncSystemTheme);
  const hasRealSessionRef = useRef(false);
  const activeScopeRef = useRef<string | null>(null);
  const hydrationGenRef = useRef(0);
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

    const transitionToScope = (nextScope: string | null) => {
      if (activeScopeRef.current !== nextScope) {
        resetWorkspaceCache();
        activeScopeRef.current = nextScope;
        useAppStore.getState().setUser(null);
        if (mounted && nextScope !== null) {
          // Force loading gate until the new account's profile finishes hydrating so
          // previous demo/account UI can never render even for one frame.
          setIsAuthenticated(null);
        }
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
      const gen = ++hydrationGenRef.current;
      transitionToScope('demo');
      scheduleDemoExpiry(demoSession.expiresAt);
      try {
        const demoUser = await profileApi.hydrateFromDemoToken({
          shouldAbort: () => !mounted || hasRealSessionRef.current || gen !== hydrationGenRef.current,
        });
        if (!mounted || hasRealSessionRef.current || gen !== hydrationGenRef.current) return;
        setUser(demoUser);
        setIsAuthenticated(true);
      } catch {
        if (!mounted || hasRealSessionRef.current || gen !== hydrationGenRef.current) return;
        // Only clear demo session after retries are exhausted (or non-transient failure).
        clearDemoSession();
        transitionToScope(null);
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
        hydrationGenRef.current += 1;
        clearDemoExpiryTimer();
        transitionToScope(null);
        if (!mounted) return;
        setUser(null);
        setIsAuthenticated(false);
        return;
      }

      // Real Supabase session always takes precedence over any stored demo token.
      const gen = ++hydrationGenRef.current;
      const nextScope = `user:${session.user.id}`;
      hasRealSessionRef.current = true;
      clearDemoExpiryTimer();
      transitionToScope(nextScope);
      clearDemoSession();

      const hydratedUser = await profileApi.hydrateFromSession(session);
      if (!mounted || gen !== hydrationGenRef.current) return;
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
          transitionToScope(null);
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
        hasRealSessionRef.current = false;
        hydrationGenRef.current += 1;
        clearDemoExpiryTimer();
        resetWorkspaceCache();
        activeScopeRef.current = null;
        useAppStore.getState().setUser(null);
        if (mounted) {
          setIsAuthenticated(false);
        }
        return;
      } else if (event === 'SIGNED_IN' && session?.user) {
        const nextScope = `user:${session.user.id}`;
        if (activeScopeRef.current !== nextScope) {
          hasRealSessionRef.current = true;
          clearDemoExpiryTimer();
          resetWorkspaceCache();
          activeScopeRef.current = nextScope;
          useAppStore.getState().setUser(null);
          clearDemoSession();
          if (mounted) {
            setIsAuthenticated(null);
          }
        }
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
        hydrationGenRef.current += 1;
        clearDemoExpiryTimer();
        transitionToScope(null);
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
    beginAuthTransition: () => {
      hydrationGenRef.current += 1;
      resetWorkspaceCache();
      useAppStore.getState().setUser(null);
      setIsAuthenticated(null);
    },
    logout: async () => {
      hydrationGenRef.current += 1;
      hasRealSessionRef.current = false;
      activeScopeRef.current = null;
      if (demoExpiryTimerRef.current !== null) {
        window.clearTimeout(demoExpiryTimerRef.current);
        demoExpiryTimerRef.current = null;
      }
      // Synchronously abort requests, wipe cache, and unmount authenticated shell BEFORE signOut resolves.
      resetWorkspaceCache();
      useAppStore.getState().setUser(null);
      setIsPasswordRecovery(false);
      setIsAuthenticated(false);
      clearDemoSession();
      await supabase.auth.signOut().catch(() => {});
    },
  };
}

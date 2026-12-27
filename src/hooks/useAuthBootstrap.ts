import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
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
  const hydratingScopeRef = useRef<string | null>(null);
  const hydrationGenRef = useRef(0);
  const demoExpiryTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const hydrateRealSessionRef = useRef<((session: Session) => Promise<void>) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => syncSystemTheme();
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [syncSystemTheme]);

  useEffect(() => {
    mountedRef.current = true;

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
        if (mountedRef.current && nextScope !== null) {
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
      hydratingScopeRef.current = 'demo';
      transitionToScope('demo');
      scheduleDemoExpiry(demoSession.expiresAt);
      try {
        const demoUser = await profileApi.hydrateFromDemoToken({
          shouldAbort: () =>
            !mountedRef.current || hasRealSessionRef.current || gen !== hydrationGenRef.current,
        });
        if (!mountedRef.current || hasRealSessionRef.current || gen !== hydrationGenRef.current) {
          return;
        }
        hydratingScopeRef.current = null;
        setUser(demoUser);
        setIsAuthenticated(true);
      } catch {
        if (!mountedRef.current || hasRealSessionRef.current || gen !== hydrationGenRef.current) {
          return;
        }
        hydratingScopeRef.current = null;
        // Only clear demo session after retries are exhausted (or non-transient failure).
        clearDemoSession();
        transitionToScope(null);
        setUser(null);
        setIsAuthenticated(false);
      }
    };

    const hydrateRealSession = async (session: Session) => {
      const nextScope = `user:${session.user.id}`;
      // Deduplicate concurrent hydration calls for the exact same account scope
      // (e.g., onAuthStateChange('SIGNED_IN') firing right before Auth.onLogin(session)).
      if (activeScopeRef.current === nextScope && hydratingScopeRef.current === nextScope) {
        return;
      }

      const gen = ++hydrationGenRef.current;
      hasRealSessionRef.current = true;
      hydratingScopeRef.current = nextScope;
      clearDemoExpiryTimer();
      transitionToScope(nextScope);
      clearDemoSession();

      const hydratedUser = await profileApi.hydrateFromSession(session);
      if (!mountedRef.current || gen !== hydrationGenRef.current) return;
      hydratingScopeRef.current = null;
      setUser(hydratedUser);
      setIsAuthenticated(true);
    };

    hydrateRealSessionRef.current = hydrateRealSession;

    const hydrate = async (
      session: Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session'],
    ) => {
      if (!session?.user) {
        hasRealSessionRef.current = false;
        hydratingScopeRef.current = null;
        const activeDemo = getDemoSession();
        if (activeDemo) {
          await hydrateDemo(activeDemo);
          return;
        }
        hydrationGenRef.current += 1;
        clearDemoExpiryTimer();
        transitionToScope(null);
        if (!mountedRef.current) return;
        setUser(null);
        setIsAuthenticated(false);
        return;
      }

      await hydrateRealSession(session);
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        void hydrate(session);
      } else {
        const activeDemo = getDemoSession();
        if (activeDemo) {
          void hydrateDemo(activeDemo);
        } else if (mountedRef.current) {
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
        hydratingScopeRef.current = null;
        hydrationGenRef.current += 1;
        clearDemoExpiryTimer();
        resetWorkspaceCache();
        activeScopeRef.current = null;
        useAppStore.getState().setUser(null);
        if (mountedRef.current) {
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
          if (mountedRef.current) {
            setIsAuthenticated(null);
          }
        }
      }
      void hydrate(session);
    });

    const unsubscribeDemo = subscribeDemoSession((nextDemo) => {
      if (hasRealSessionRef.current) return;
      if (nextDemo) {
        if (mountedRef.current) {
          setIsAuthenticated(null);
        }
        void hydrateDemo(nextDemo);
      } else {
        hydrationGenRef.current += 1;
        hydratingScopeRef.current = null;
        clearDemoExpiryTimer();
        transitionToScope(null);
        if (!mountedRef.current) return;
        setUser(null);
        setIsAuthenticated(false);
      }
    });

    return () => {
      mountedRef.current = false;
      hydrateRealSessionRef.current = null;
      clearDemoExpiryTimer();
      subscription.unsubscribe();
      unsubscribeDemo();
    };
  }, [setUser]);

  const beginAuthTransition = useCallback((session?: Session) => {
    if (session?.user) {
      const nextScope = `user:${session.user.id}`;
      // If onAuthStateChange('SIGNED_IN') already cleared the cache and started hydrating
      // this exact user, DO NOT bump hydrationGenRef and discard the in-flight profile fetch!
      if (
        activeScopeRef.current === nextScope &&
        (hydratingScopeRef.current === nextScope || useAppStore.getState().user?.id === session.user.id)
      ) {
        return;
      }
      void hydrateRealSessionRef.current?.(session);
      return;
    }

    // Fallback when called without a session object: only reset if not already hydrating a real user.
    if (hydratingScopeRef.current?.startsWith('user:')) {
      return;
    }
    hydrationGenRef.current += 1;
    hydratingScopeRef.current = null;
    resetWorkspaceCache();
    useAppStore.getState().setUser(null);
    setIsAuthenticated(null);
  }, []);

  const logout = useCallback(async () => {
    hydrationGenRef.current += 1;
    hasRealSessionRef.current = false;
    activeScopeRef.current = null;
    hydratingScopeRef.current = null;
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
  }, []);

  return {
    user,
    isAuthenticated,
    isPasswordRecovery,
    clearPasswordRecovery: () => setIsPasswordRecovery(false),
    setIsAuthenticated,
    beginAuthTransition,
    logout,
  };
}

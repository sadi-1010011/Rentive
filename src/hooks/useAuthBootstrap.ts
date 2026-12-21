import { useEffect, useState } from 'react';
import { profileApi } from '@/api';
import { useThemeStore } from '@/hooks/useTheme';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';

export function useAuthBootstrap() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const { user, setUser } = useAppStore();
  const syncSystemTheme = useThemeStore((s) => s.syncSystemTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => syncSystemTheme();
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [syncSystemTheme]);

  useEffect(() => {
    let mounted = true;

    const hydrate = async (
      session: Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session'],
    ) => {
      if (!session?.user) {
        if (!mounted) return;
        setIsAuthenticated(false);
        setUser(null);
        return;
      }

      const hydratedUser = await profileApi.hydrateFromSession(session);
      if (!mounted) return;
      setUser(hydratedUser);
      setIsAuthenticated(true);
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        void hydrate(session);
      } else if (mounted) {
        setIsAuthenticated(false);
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

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [setUser]);

  return {
    user,
    isAuthenticated,
    isPasswordRecovery,
    clearPasswordRecovery: () => setIsPasswordRecovery(false),
    setIsAuthenticated,
    logout: async () => {
      await supabase.auth.signOut();
      setIsPasswordRecovery(false);
      setIsAuthenticated(false);
      setUser(null);
    },
  };
}

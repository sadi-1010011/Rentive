/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { supabase } from './lib/supabase';
import type { Session } from '@supabase/supabase-js';
import type { ApiNotification } from './types/api';
import {
  Package,
  FolderTree,
  CalendarCheck2,
  CalendarDays,
  BarChart3,
  KeyRound,
  Bell,
  LayoutGridIcon,
  User,
  Menu,
  ChevronRight,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from './lib/api';
import { pageTransitionVariants, SPRING_SNAPPY } from './lib/motion';

import Splash from './components/Splash';
import Auth from './components/Auth';
import Onboarding from './components/Onboarding';
import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import AssetDetails from './components/AssetDetails';
import Categories from './components/Categories';
import Bookings from './components/Bookings';
import Analytics from './components/Analytics';
import Profile from './components/Profile';
import Notifications from './components/Notifications';
import CalendarView from './components/CalendarView';
import { useAppStore } from './store/useAppStore';
import { Modal, ToastContainer, ThemeSwitcher } from './components/ui';
import { useToastStore } from './hooks/useToast';
import { useThemeStore } from './hooks/useTheme';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const { user, setUser } = useAppStore();
  const { toasts, dismissToast } = useToastStore();
  const syncSystemTheme = useThemeStore((s) => s.syncSystemTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => syncSystemTheme();
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [syncSystemTheme]);

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unreadCount'],
    queryFn: async () => {
      const { data } = await api.get('/notifications');
      return Array.isArray(data) ? data.filter((n: ApiNotification) => !n.is_read).length : 0;
    },
    enabled: Boolean(isAuthenticated && user?.hasCompletedOnboarding),
  });

  useEffect(() => {
    const loadProfile = async (session: Session | null) => {
      if (!session?.user) {
        setIsAuthenticated(false);
        setUser(null);
        return;
      }

      try {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();

        if (error && error.code !== 'PGRST116') {
          // Non-fatal: continue with session metadata fallback
        }

        let prefs = {
          smsAlerts: true,
          emailAlerts: true,
          lowInventory: true,
          weeklyReports: false,
        };
        if (profile?.preferences) {
          try {
            prefs =
              typeof profile.preferences === 'string'
                ? JSON.parse(profile.preferences)
                : profile.preferences;
          } catch {
            // Ignore malformed preferences JSON
          }
        }

        setUser({
          id: session.user.id,
          name: profile?.full_name || session.user.user_metadata?.full_name || 'User',
          email: session.user.email || '',
          businessName: profile?.business_name || '',
          avatar: profile?.avatar_url || '',
          hasCompletedOnboarding: profile?.onboarding_completed || false,
          businessType: profile?.industry || '',
          currency: profile?.currency || 'INR',
          timezone: profile?.timezone || 'PST',
          phone: profile?.phone || '',
          notifications: prefs,
        });
        setIsAuthenticated(true);
      } catch {
        // Fallback for new users
        setUser({
          id: session.user.id,
          name: session.user.user_metadata?.full_name || 'User',
          email: session.user.email || '',
          businessName: '',
          avatar: '',
          hasCompletedOnboarding: false,
          businessType: '',
          currency: 'INR',
          timezone: 'PST',
          phone: '',
          notifications: {
            smsAlerts: true,
            emailAlerts: true,
            lowInventory: true,
            weeklyReports: false,
          },
        });
        setIsAuthenticated(true);
      }
    };

    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        loadProfile(session);
      } else {
        setIsAuthenticated(false);
      }
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      loadProfile(session);
    });

    return () => subscription.unsubscribe();
  }, [setUser]);

  if (showSplash) {
    return <Splash onComplete={() => setShowSplash(false)} />;
  }

  if (isAuthenticated === null || (isAuthenticated && !user)) {
    return (
      <div className="bg-canvas text-ink flex min-h-screen items-center justify-center">
        Loading...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Auth onLogin={() => setIsAuthenticated(true)} />;
  }

  if (isAuthenticated && user && !user.hasCompletedOnboarding) {
    return <Onboarding />;
  }

  const menuItems = [
    { id: 'dashboard', path: '/', label: 'Dashboard', icon: LayoutGridIcon },
    { id: 'inventory', path: '/inventory', label: 'Inventory', icon: Package },
    { id: 'bookings', path: '/bookings', label: 'Bookings', icon: CalendarCheck2 },
    { id: 'analytics', path: '/analytics', label: 'Analytics', icon: BarChart3 },
  ];

  const secondaryMenuItems = [
    { id: 'categories', path: '/categories', label: 'Categories', icon: FolderTree },
    { id: 'calendar', path: '/calendar', label: 'Calendar', icon: CalendarDays },
    {
      id: 'notifications',
      path: '/notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadCount,
    },
  ];

  const currentPath = location.pathname;
  const getIsActive = (path: string) => {
    if (path === '/' && currentPath === '/') return true;
    if (path !== '/' && currentPath.startsWith(path)) return true;
    return false;
  };

  const isSecondaryActive =
    secondaryMenuItems.some((item) => getIsActive(item.path)) || getIsActive('/profile');

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-canvas text-ink flex min-h-screen flex-col font-sans transition-colors duration-200 md:flex-row">
        {/* Premium Desktop Sidebar Navigation */}
        <aside className="bg-surface-alt border-edge sticky top-0 hidden h-screen w-64 flex-col justify-between border-r p-6 md:flex">
          <div className="space-y-8">
            {/* Logo Frame */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-surface border-edge flex h-10 w-10 items-center justify-center rounded-full border shadow-sm">
                  <KeyRound className="text-brand-accent h-5 w-5 stroke-[1.5]" />
                </div>
                <div>
                  <h2 className="text-ink font-sans text-xl font-bold tracking-tight">Rentive</h2>
                  <span className="text-ink-muted text-[9px] font-bold tracking-wider uppercase">
                    Workspace Hub
                  </span>
                </div>
              </div>
            </div>

            {/* Nav links */}
            <nav className="space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = getIsActive(item.path);
                return (
                  <button
                    key={item.id}
                    onClick={() => navigate(item.path)}
                    className={`relative flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-3.5 text-sm font-semibold tracking-wide transition-colors duration-150 ${
                      isActive
                        ? 'text-brand'
                        : 'text-ink-secondary dark:hover:bg-surface-muted hover:text-ink hover:bg-white/60'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebarActivePill"
                        transition={SPRING_SNAPPY}
                        className="bg-surface border-edge absolute inset-0 rounded-xl border shadow-sm"
                      />
                    )}
                    <div className="relative z-10 flex items-center gap-3.5">
                      <Icon
                        className={`h-5 w-5 ${isActive ? 'text-brand-accent' : 'text-ink-muted'}`}
                      />
                      <span>{item.label}</span>
                    </div>
                    {isActive && (
                      <span className="bg-brand-accent relative z-10 h-1.5 w-1.5 rounded-full" />
                    )}
                  </button>
                );
              })}
              <div className="border-edge mt-4 space-y-1 border-t pt-4">
                {secondaryMenuItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = getIsActive(item.path);
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.path)}
                      className={`relative flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold tracking-wide transition-colors duration-150 ${
                        isActive
                          ? 'text-brand'
                          : 'text-ink-secondary dark:hover:bg-surface-muted hover:text-ink hover:bg-white/60'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="sidebarActivePill"
                          transition={SPRING_SNAPPY}
                          className="bg-surface border-edge absolute inset-0 rounded-xl border shadow-sm"
                        />
                      )}
                      <div className="relative z-10 flex items-center gap-3.5">
                        <Icon
                          className={`h-4.5 w-4.5 ${isActive ? 'text-brand-accent' : 'text-ink-muted'}`}
                        />
                        <span>{item.label}</span>
                      </div>
                      {item.badge ? (
                        <span className="relative z-10 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {item.badge}
                        </span>
                      ) : isActive ? (
                        <span className="bg-brand-accent relative z-10 h-1.5 w-1.5 rounded-full" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>

          {/* Desktop Footer: Theme Switcher & Account Card */}
          <div className="space-y-3">
            <ThemeSwitcher compact layoutId="sidebarThemeSwitcher" />
            <button
              onClick={() => navigate('/profile')}
              className="bg-surface hover:bg-surface-muted border-edge flex w-full cursor-pointer items-center gap-3 rounded-xl border p-4 text-left shadow-sm transition-colors"
            >
              <div className="bg-surface-subtle text-ink flex h-9 w-9 items-center justify-center overflow-hidden rounded-full text-xs font-bold shadow-inner">
                {user?.avatar ? (
                  <img src={user.avatar} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  <User className="text-ink-faint h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <h4 className="text-ink truncate text-xs font-bold">
                  {user?.businessName || 'Rentive'}
                </h4>
                <span className="dark:text-ink-muted text-[10px] text-gray-400">
                  Account Active
                </span>
              </div>
            </button>
          </div>
        </aside>

        {/* Main Content Area Container */}
        <main className="mx-auto min-h-screen w-full max-w-6xl flex-1 px-4 pb-28 md:p-8 md:pb-8">
          {/* Mobile Sticky Glass Header */}
          <div className="bg-canvas/90 border-edge sticky top-0 z-30 -mx-4 mb-5 flex items-center justify-between border-b px-4 py-3 backdrop-blur-md md:hidden">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                onClick={() => navigate('/profile')}
                className="bg-surface border-edge dark:hover:bg-surface-muted flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border shadow-sm hover:bg-gray-50"
                aria-label="Profile"
              >
                {user?.avatar ? (
                  <img src={user.avatar} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  <User className="text-ink-faint h-5 w-5" />
                )}
              </button>
              <h1 className="text-ink truncate font-sans text-lg font-bold">
                {user?.businessName || 'Rentive'}
              </h1>
            </div>
            <button
              onClick={() => navigate('/notifications')}
              className="bg-surface border-edge hover:bg-surface-muted text-brand relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border shadow-sm transition-all"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="dark:border-surface absolute top-2 right-2 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-600" />
              )}
            </button>
          </div>

          {/* Dynamic Screen Injector with Smooth Route Transitions */}
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              variants={pageTransitionVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <Routes location={location}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/inventory" element={<Inventory />} />
                <Route path="/inventory/asset/:assetId" element={<AssetDetails />} />
                <Route path="/categories" element={<Categories />} />
                <Route path="/bookings" element={<Bookings />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route
                  path="/profile"
                  element={
                    <Profile
                      onLogout={async () => {
                        await supabase.auth.signOut();
                        setIsAuthenticated(false);
                        setUser(null);
                      }}
                    />
                  }
                />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/calendar" element={<CalendarView />} />
                <Route path="*" element={<Dashboard />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Tactile Glass-morphism Mobile Bottom Dock Navigation */}
        <nav className="bg-surface/95 border-edge pb-safe fixed right-0 bottom-0 left-0 z-40 flex justify-around rounded-t-2xl border-t px-1 pt-2 shadow-lg backdrop-blur-md md:hidden">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = getIsActive(item.path);
            return (
              <motion.button
                key={item.id}
                whileTap={{ scale: 0.92 }}
                onClick={() => navigate(item.path)}
                className="relative flex min-w-14 cursor-pointer flex-col items-center gap-1 px-2.5 py-1.5 transition-colors"
              >
                {isActive && (
                  <motion.span
                    layoutId="mobileNavIndicator"
                    transition={SPRING_SNAPPY}
                    className="bg-brand absolute -top-2 h-1 w-7 rounded-full"
                  />
                )}
                <Icon
                  className={`h-5.5 w-5.5 transition-colors ${isActive ? 'text-brand' : 'text-ink-muted'}`}
                />
                <span
                  className={`text-[9px] font-bold tracking-wider uppercase ${isActive ? 'text-brand' : 'text-ink-muted'}`}
                >
                  {item.label}
                </span>
              </motion.button>
            );
          })}
          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={() => setShowMobileMenu(true)}
            className="relative flex min-w-14 cursor-pointer flex-col items-center gap-1 px-2.5 py-1.5 transition-colors"
          >
            {isSecondaryActive && (
              <motion.span
                layoutId="mobileNavIndicator"
                transition={SPRING_SNAPPY}
                className="bg-brand absolute -top-2 h-1 w-7 rounded-full"
              />
            )}
            <div className="relative">
              <Menu
                className={`h-5.5 w-5.5 transition-colors ${isSecondaryActive ? 'text-brand' : 'text-ink-muted'}`}
              />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-red-600" />
              )}
            </div>
            <span
              className={`text-[9px] font-bold tracking-wider uppercase ${isSecondaryActive ? 'text-brand' : 'text-ink-muted'}`}
            >
              More
            </span>
          </motion.button>
        </nav>

        {/* Mobile More Menu Bottom Sheet */}
        <Modal
          isOpen={showMobileMenu}
          onClose={() => setShowMobileMenu(false)}
          title="Workspace"
          subtitle="Quick navigation & appearance"
          size="sm"
        >
          <div className="space-y-4">
            <div>
              <p className="text-ink-muted mb-2 text-[11px] font-bold tracking-wider uppercase">
                Appearance
              </p>
              <ThemeSwitcher layoutId="mobileMoreThemeSwitcher" />
            </div>
            <div className="space-y-2">
              {[
                ...secondaryMenuItems,
                {
                  id: 'profile',
                  path: '/profile',
                  label: 'Profile & Settings',
                  icon: User,
                  badge: 0,
                },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = getIsActive(item.path);
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setShowMobileMenu(false);
                      navigate(item.path);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl border p-3.5 transition-colors ${
                      isActive
                        ? 'bg-brand-tint border-edge-strong dark:border-brand-accent/40 text-brand'
                        : 'bg-surface-field border-edge text-ink hover:bg-surface-muted dark:hover:bg-surface-subtle'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="bg-surface border-edge text-brand flex h-9 w-9 items-center justify-center rounded-xl border">
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <span className="text-sm font-semibold">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.badge ? (
                        <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          {item.badge}
                        </span>
                      ) : null}
                      <ChevronRight className="text-ink-muted h-4 w-4" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </Modal>

        {/* Global Toast Notifications */}
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}

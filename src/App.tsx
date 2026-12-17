/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ROUTES, STORAGE_KEYS } from '@/constants';
import { useAuthBootstrap } from '@/hooks/useAuthBootstrap';
import { useUnreadNotificationCountQuery } from '@/hooks/queries';
import { AppShell } from '@/components/layout';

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

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.SPLASH_SEEN) !== '1';
    } catch {
      return true;
    }
  });

  const location = useLocation();
  const { user, isAuthenticated, setIsAuthenticated, logout } = useAuthBootstrap();
  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery(
    Boolean(isAuthenticated && user?.hasCompletedOnboarding),
  );

  if (showSplash) {
    return (
      <Splash
        onComplete={() => {
          try {
            sessionStorage.setItem(STORAGE_KEYS.SPLASH_SEEN, '1');
          } catch {
            // Ignore storage restrictions
          }
          setShowSplash(false);
        }}
      />
    );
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

  return (
    <AppShell unreadCount={unreadCount}>
      <Routes location={location}>
        <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />
        <Route path={ROUTES.INVENTORY} element={<Inventory />} />
        <Route path={ROUTES.INVENTORY_ASSET_DETAIL} element={<AssetDetails />} />
        <Route path={ROUTES.CATEGORIES} element={<Categories />} />
        <Route path={ROUTES.BOOKINGS} element={<Bookings />} />
        <Route path={ROUTES.ANALYTICS} element={<Analytics />} />
        <Route path={ROUTES.PROFILE} element={<Profile onLogout={logout} />} />
        <Route path={ROUTES.NOTIFICATIONS} element={<Notifications />} />
        <Route path={ROUTES.CALENDAR} element={<CalendarView />} />
        <Route path="*" element={<Navigate to={ROUTES.DASHBOARD} replace />} />
      </Routes>
    </AppShell>
  );
}

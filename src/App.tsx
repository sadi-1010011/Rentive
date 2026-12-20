/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ROUTES, STORAGE_KEYS } from '@/constants';
import { useAuthBootstrap } from '@/hooks/useAuthBootstrap';
import { useUnreadNotificationCountQuery } from '@/hooks/queries';
import { AppShell } from '@/components/layout';

import LandingPage from './components/landing/LandingPage';
import Splash from './components/Splash';
import Auth from './components/Auth';
import Onboarding from './components/Onboarding';

const AboutPage = lazy(() => import('./components/pages/AboutPage'));
const ContactPage = lazy(() => import('./components/pages/ContactPage'));
const PrivacyPolicy = lazy(() => import('./components/legal/PrivacyPolicy'));
const TermsOfService = lazy(() => import('./components/legal/TermsOfService'));
const Dashboard = lazy(() => import('./components/Dashboard'));
const Inventory = lazy(() => import('./components/Inventory'));
const AssetDetails = lazy(() => import('./components/AssetDetails'));
const Categories = lazy(() => import('./components/Categories'));
const Customers = lazy(() => import('./components/Customers'));
const CustomerDetails = lazy(() => import('./components/CustomerDetails'));
const Bookings = lazy(() => import('./components/Bookings'));
const Analytics = lazy(() => import('./components/Analytics'));
const Profile = lazy(() => import('./components/Profile'));
const Notifications = lazy(() => import('./components/Notifications'));
const CalendarView = lazy(() => import('./components/CalendarView'));

function RouteFallback() {
  return (
    <div className="bg-canvas text-ink-muted flex min-h-screen items-center justify-center text-sm">
      Loading...
    </div>
  );
}

const PUBLIC_PATHS = new Set<string>([
  ROUTES.LANDING,
  ROUTES.ABOUT,
  ROUTES.CONTACT,
  ROUTES.LOGIN,
  ROUTES.SIGNUP,
  ROUTES.PRIVACY,
  ROUTES.TERMS,
]);

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.SPLASH_SEEN) !== '1';
    } catch {
      return true;
    }
  });

  const location = useLocation();
  const isPublicRoute = PUBLIC_PATHS.has(location.pathname);

  const { user, isAuthenticated, setIsAuthenticated, logout } = useAuthBootstrap();
  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery(
    Boolean(isAuthenticated && user?.hasCompletedOnboarding),
  );

  // Instant public routes (Landing, About, Contact, Legal) — zero splash delay and zero auth redirect
  if (location.pathname === ROUTES.LANDING) {
    return <LandingPage isAuthenticated={isAuthenticated === true} />;
  }

  if (location.pathname === ROUTES.ABOUT) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <AboutPage isAuthenticated={isAuthenticated === true} />
      </Suspense>
    );
  }

  if (location.pathname === ROUTES.CONTACT) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <ContactPage isAuthenticated={isAuthenticated === true} />
      </Suspense>
    );
  }

  if (location.pathname === ROUTES.PRIVACY) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <PrivacyPolicy isAuthenticated={isAuthenticated === true} />
      </Suspense>
    );
  }

  if (location.pathname === ROUTES.TERMS) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <TermsOfService isAuthenticated={isAuthenticated === true} />
      </Suspense>
    );
  }

  if (location.pathname === ROUTES.LOGIN || location.pathname === ROUTES.SIGNUP) {
    if (isAuthenticated === true) {
      return <Navigate to={ROUTES.DASHBOARD} replace />;
    }
    return (
      <Auth
        initialMode={location.pathname === ROUTES.SIGNUP ? 'signup' : 'login'}
        onLogin={() => setIsAuthenticated(true)}
      />
    );
  }

  // Protected workspace routes
  if (isAuthenticated === null || (isAuthenticated && !user)) {
    return <RouteFallback />;
  }

  if (!isAuthenticated) {
    return <Navigate to={isPublicRoute ? ROUTES.LANDING : ROUTES.LOGIN} replace />;
  }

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

  if (user && !user.hasCompletedOnboarding) {
    return <Onboarding />;
  }

  return (
    <AppShell unreadCount={unreadCount}>
      <Suspense fallback={<RouteFallback />}>
        <Routes location={location}>
          <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />
          <Route path={ROUTES.INVENTORY} element={<Inventory />} />
          <Route path={ROUTES.INVENTORY_ASSET_DETAIL} element={<AssetDetails />} />
          <Route path={ROUTES.CATEGORIES} element={<Categories />} />
          <Route path={ROUTES.CUSTOMERS} element={<Customers />} />
          <Route path={ROUTES.CUSTOMER_DETAIL} element={<CustomerDetails />} />
          <Route path={ROUTES.BOOKINGS} element={<Bookings />} />
          <Route path={ROUTES.ANALYTICS} element={<Analytics />} />
          <Route path={ROUTES.PROFILE} element={<Profile onLogout={logout} />} />
          <Route path={ROUTES.NOTIFICATIONS} element={<Notifications />} />
          <Route path={ROUTES.CALENDAR} element={<CalendarView />} />
          <Route path="*" element={<Navigate to={ROUTES.DASHBOARD} replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}

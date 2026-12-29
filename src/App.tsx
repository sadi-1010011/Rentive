/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES, STORAGE_KEYS } from '@/constants';
import { useAuthBootstrap } from '@/hooks/useAuthBootstrap';
import { getWorkspaceScope, useUnreadNotificationCountQuery } from '@/hooks/queries';
import { hasAuthCallbackParams } from '@/lib/authCallback';
import { prefetchCoreRoutesOnIdle, workspaceRouteLoaders } from '@/lib/routePrefetch';
import { AppShell } from '@/components/layout';
import {
  BrandLoader,
  PublicRouteSkeleton,
  PwaStatusBanner,
  RouteSkeleton,
  type PwaInstallPlacement,
} from '@/components/shared';

import LandingPage from './components/landing/LandingPage';
import Splash from './components/Splash';
import Auth from './components/Auth';
import Onboarding from './components/Onboarding';

const AboutPage = lazy(() => import('./components/pages/AboutPage'));
const ContactPage = lazy(() => import('./components/pages/ContactPage'));
const PublicInvoicePage = lazy(() => import('./components/pages/PublicInvoicePage'));
const NotFoundPage = lazy(() => import('./components/pages/NotFoundPage'));
const PrivacyPolicy = lazy(() => import('./components/legal/PrivacyPolicy'));
const TermsOfService = lazy(() => import('./components/legal/TermsOfService'));
const RefundPolicy = lazy(() => import('./components/legal/RefundPolicy'));
const VerifyEmailPage = lazy(() => import('./components/auth/VerifyEmailPage'));
const AuthCallbackPage = lazy(() => import('./components/auth/AuthCallbackPage'));
const ResetPasswordPage = lazy(() => import('./components/auth/ResetPasswordPage'));
const Dashboard = lazy(workspaceRouteLoaders[ROUTES.DASHBOARD]);
const Inventory = lazy(workspaceRouteLoaders[ROUTES.INVENTORY]);
const AssetDetails = lazy(workspaceRouteLoaders[ROUTES.INVENTORY_ASSET_DETAIL]);
const Maintenance = lazy(workspaceRouteLoaders[ROUTES.MAINTENANCE]);
const Categories = lazy(workspaceRouteLoaders[ROUTES.CATEGORIES]);
const Customers = lazy(workspaceRouteLoaders[ROUTES.CUSTOMERS]);
const CustomerDetails = lazy(workspaceRouteLoaders[ROUTES.CUSTOMER_DETAIL]);
const Bookings = lazy(workspaceRouteLoaders[ROUTES.BOOKINGS]);
const Analytics = lazy(workspaceRouteLoaders[ROUTES.ANALYTICS]);
const Profile = lazy(workspaceRouteLoaders[ROUTES.PROFILE]);
const Settings = lazy(workspaceRouteLoaders[ROUTES.SETTINGS]);
const Notifications = lazy(workspaceRouteLoaders[ROUTES.NOTIFICATIONS]);
const CalendarView = lazy(workspaceRouteLoaders[ROUTES.CALENDAR]);

function RouteFallback({
  fullScreen = true,
  label = 'Loading workspace',
  delayMs = 0,
}: {
  fullScreen?: boolean;
  label?: string;
  delayMs?: number;
}) {
  return <BrandLoader fullScreen={fullScreen} label={label} delayMs={delayMs} />;
}

const PROTECTED_PREFIXES = [
  ROUTES.DASHBOARD,
  ROUTES.INVENTORY,
  ROUTES.MAINTENANCE,
  ROUTES.CATEGORIES,
  ROUTES.CUSTOMERS,
  ROUTES.BOOKINGS,
  ROUTES.ANALYTICS,
  ROUTES.CALENDAR,
  ROUTES.NOTIFICATIONS,
  ROUTES.PROFILE,
  ROUTES.SETTINGS,
] as const;

function isKnownProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.SPLASH_SEEN) !== '1';
    } catch {
      return true;
    }
  });

  const location = useLocation();
  const navigate = useNavigate();
  const isProtectedRoute = isKnownProtectedPath(location.pathname);

  const {
    user,
    isAuthenticated,
    isPasswordRecovery,
    clearPasswordRecovery,
    beginAuthTransition,
    logout,
  } = useAuthBootstrap();
  const isWorkspaceReady = Boolean(isAuthenticated && user?.hasCompletedOnboarding);
  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery(isWorkspaceReady);

  useEffect(() => {
    if (!isWorkspaceReady) return;
    return prefetchCoreRoutesOnIdle();
  }, [isWorkspaceReady]);

  let content: ReactNode;

  // Forward Supabase email/OAuth callbacks that land on `/` directly to `/auth/callback`
  if (
    location.pathname === ROUTES.LANDING &&
    hasAuthCallbackParams(location.search, location.hash)
  ) {
    content = (
      <Navigate
        to={`${ROUTES.AUTH_CALLBACK}${location.search}${location.hash}`}
        replace
      />
    );
  } else if (isPasswordRecovery && location.pathname !== ROUTES.RESET_PASSWORD) {
    content = <Navigate to={ROUTES.RESET_PASSWORD} replace />;
  } else if (location.pathname === ROUTES.AUTH_CALLBACK) {
    content = (
      <Suspense fallback={<RouteFallback label="Verifying link" />}>
        <AuthCallbackPage />
      </Suspense>
    );
  } else if (location.pathname === ROUTES.VERIFY_EMAIL) {
    content = (
      <Suspense fallback={<RouteFallback label="Loading page" />}>
        <VerifyEmailPage />
      </Suspense>
    );
  } else if (location.pathname === ROUTES.RESET_PASSWORD) {
    content =
      isAuthenticated === null && !isPasswordRecovery ? (
        <RouteFallback label="Checking reset session" />
      ) : (
        <Suspense fallback={<RouteFallback label="Loading page" />}>
          <ResetPasswordPage
            hasSession={Boolean(isAuthenticated || isPasswordRecovery)}
            onPasswordReset={clearPasswordRecovery}
          />
        </Suspense>
      );
  } else if (location.pathname === ROUTES.LANDING) {
    content = <LandingPage isAuthenticated={isAuthenticated === true} />;
  } else if (location.pathname === ROUTES.ABOUT) {
    content = (
      <Suspense fallback={<PublicRouteSkeleton />}>
        <AboutPage isAuthenticated={isAuthenticated === true} />
      </Suspense>
    );
  } else if (location.pathname === ROUTES.CONTACT) {
    content = (
      <Suspense fallback={<PublicRouteSkeleton />}>
        <ContactPage isAuthenticated={isAuthenticated === true} />
      </Suspense>
    );
  } else if (location.pathname === ROUTES.PRIVACY) {
    content = (
      <Suspense fallback={<PublicRouteSkeleton />}>
        <PrivacyPolicy isAuthenticated={isAuthenticated === true} />
      </Suspense>
    );
  } else if (location.pathname === ROUTES.TERMS) {
    content = (
      <Suspense fallback={<PublicRouteSkeleton />}>
        <TermsOfService isAuthenticated={isAuthenticated === true} />
      </Suspense>
    );
  } else if (location.pathname === ROUTES.REFUND) {
    content = (
      <Suspense fallback={<PublicRouteSkeleton />}>
        <RefundPolicy isAuthenticated={isAuthenticated === true} />
      </Suspense>
    );
  } else if (location.pathname.startsWith('/i/')) {
    content = (
      <Suspense fallback={<PublicRouteSkeleton />}>
        <Routes location={location}>
          <Route path={ROUTES.PUBLIC_INVOICE} element={<PublicInvoicePage />} />
          <Route path="*" element={<NotFoundPage isAuthenticated={isAuthenticated === true} />} />
        </Routes>
      </Suspense>
    );
  } else if (location.pathname === ROUTES.LOGIN || location.pathname === ROUTES.SIGNUP) {
    if (isAuthenticated === true) {
      content = <Navigate to={ROUTES.DASHBOARD} replace />;
    } else {
      content = (
        <Auth
          initialMode={location.pathname === ROUTES.SIGNUP ? 'signup' : 'login'}
          onLogin={(session) => {
            beginAuthTransition(session);
            navigate(ROUTES.DASHBOARD, { replace: true });
          }}
        />
      );
    }
  } else if (!isProtectedRoute) {
    content = (
      <Suspense fallback={<RouteFallback />}>
        <NotFoundPage isAuthenticated={isAuthenticated === true} />
      </Suspense>
    );
  } else if (isAuthenticated === null || (isAuthenticated && !user)) {
    content = <RouteFallback />;
  } else if (!isAuthenticated) {
    content = <Navigate to={ROUTES.LOGIN} replace />;
  } else if (showSplash && !user?.isDemo) {
    content = (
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
  } else if (user && !user.hasCompletedOnboarding) {
    content = <Onboarding />;
  } else {
    const workspaceScope = getWorkspaceScope(user);
    content = (
      <AppShell key={workspaceScope} unreadCount={unreadCount} onLogout={logout}>
        <Suspense key={location.pathname} fallback={<RouteSkeleton pathname={location.pathname} />}>
          <Routes location={location} key={location.pathname}>
            <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />
            <Route path={ROUTES.INVENTORY} element={<Inventory />} />
            <Route path={ROUTES.INVENTORY_ASSET_DETAIL} element={<AssetDetails />} />
            <Route path={ROUTES.MAINTENANCE} element={<Maintenance />} />
            <Route path={ROUTES.CATEGORIES} element={<Categories />} />
            <Route path={ROUTES.CUSTOMERS} element={<Customers />} />
            <Route path={ROUTES.CUSTOMER_DETAIL} element={<CustomerDetails />} />
            <Route path={ROUTES.BOOKINGS} element={<Bookings />} />
            <Route path={ROUTES.ANALYTICS} element={<Analytics />} />
            <Route path={ROUTES.PROFILE} element={<Profile onLogout={logout} />} />
            <Route path={ROUTES.SETTINGS} element={<Settings onLogout={logout} />} />
            <Route path={ROUTES.NOTIFICATIONS} element={<Notifications />} />
            <Route path={ROUTES.CALENDAR} element={<CalendarView />} />
            <Route path="*" element={<Navigate to={ROUTES.DASHBOARD} replace />} />
          </Routes>
        </Suspense>
      </AppShell>
    );
  }

  const isAuthFlowRoute =
    location.pathname === ROUTES.LOGIN ||
    location.pathname === ROUTES.SIGNUP ||
    location.pathname === ROUTES.VERIFY_EMAIL ||
    location.pathname === ROUTES.AUTH_CALLBACK ||
    location.pathname === ROUTES.RESET_PASSWORD;
  const installPlacement: PwaInstallPlacement = isAuthFlowRoute
    ? 'hidden'
    : isProtectedRoute
      ? isWorkspaceReady && !(showSplash && !user?.isDemo)
        ? 'workspace'
        : 'hidden'
      : 'desktop-only';

  return (
    <>
      <PwaStatusBanner installPlacement={installPlacement} />
      {content}
    </>
  );
}

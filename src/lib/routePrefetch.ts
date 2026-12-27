import type { ComponentType } from 'react';
import { ROUTES } from '@/constants';

type ModuleLoader = () => Promise<{ default: ComponentType }>;

/**
 * Shared dynamic import map so React.lazy() and intent/idle prefetching
 * reuse the exact same module loaders and cache cleanly in memory.
 */
export const workspaceRouteLoaders = {
  [ROUTES.DASHBOARD]: () => import('@/components/Dashboard'),
  [ROUTES.INVENTORY]: () => import('@/components/Inventory'),
  [ROUTES.INVENTORY_ASSET_DETAIL]: () => import('@/components/AssetDetails'),
  [ROUTES.MAINTENANCE]: () => import('@/components/Maintenance'),
  [ROUTES.CATEGORIES]: () => import('@/components/Categories'),
  [ROUTES.CUSTOMERS]: () => import('@/components/Customers'),
  [ROUTES.CUSTOMER_DETAIL]: () => import('@/components/CustomerDetails'),
  [ROUTES.BOOKINGS]: () => import('@/components/Bookings'),
  [ROUTES.ANALYTICS]: () => import('@/components/Analytics'),
  [ROUTES.PROFILE]: () => import('@/components/Profile'),
  [ROUTES.SETTINGS]: () => import('@/components/Settings'),
  [ROUTES.NOTIFICATIONS]: () => import('@/components/Notifications'),
  [ROUTES.CALENDAR]: () => import('@/components/CalendarView'),
} satisfies Record<string, ModuleLoader>;

const prefetched = new Set<string>();

/** Prefetches a workspace route chunk once on hover/focus/pointer intent. */
export function prefetchRoute(path: string): void {
  if (prefetched.has(path)) return;
  const loader = workspaceRouteLoaders[path as keyof typeof workspaceRouteLoaders];
  if (!loader) return;
  prefetched.add(path);
  loader().catch(() => {
    // Allow retry if a transient network error occurred
    prefetched.delete(path);
  });
}

const CORE_PREFETCH_ROUTES = [
  ROUTES.DASHBOARD,
  ROUTES.INVENTORY,
  ROUTES.BOOKINGS,
  ROUTES.ANALYTICS,
  ROUTES.CUSTOMERS,
  ROUTES.CALENDAR,
  ROUTES.CATEGORIES,
  ROUTES.MAINTENANCE,
  ROUTES.NOTIFICATIONS,
  ROUTES.PROFILE,
  ROUTES.SETTINGS,
] as const;

/** Silently warms main workspace route chunks during browser idle time. */
export function prefetchCoreRoutesOnIdle(): () => void {
  const run = () => {
    for (const route of CORE_PREFETCH_ROUTES) {
      prefetchRoute(route);
    }
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    const id = window.requestIdleCallback(run, { timeout: 2500 });
    return () => window.cancelIdleCallback(id);
  }

  const timer = globalThis.setTimeout(run, 1200);
  return () => globalThis.clearTimeout(timer);
}

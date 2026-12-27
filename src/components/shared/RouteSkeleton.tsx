import { Skeleton, SkeletonCard, SkeletonMetric, SkeletonRow } from '@/components/ui';
import { ROUTES } from '@/constants';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import { ServerWakeBanner } from './QueryState';
import { RouteProgressBar } from './RouteProgressBar';

interface RouteSkeletonProps {
  pathname?: string;
}

/**
 * Immediate skeleton fallback rendered while a lazy workspace route chunk loads.
 * Displays within frame 0 (never blank, never previous page content) and reveals
 * the ServerWakeBanner if loading exceeds ~5s.
 */
export function RouteSkeleton({ pathname = '' }: RouteSkeletonProps) {
  const isSlow = useSlowLoading(true);
  const isMetricsRoute = pathname === ROUTES.DASHBOARD || pathname === ROUTES.ANALYTICS;
  const isListRoute =
    pathname === ROUTES.NOTIFICATIONS ||
    pathname === ROUTES.BOOKINGS ||
    pathname === ROUTES.SETTINGS ||
    pathname === ROUTES.PROFILE;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      className="space-y-6"
    >
      <RouteProgressBar />
      {isSlow && <ServerWakeBanner />}
      <div className="space-y-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>

      {isMetricsRoute ? (
        <>
          <div className="grid grid-cols-1 gap-6 md:gap-5 lg:grid-cols-2">
            <SkeletonMetric />
            <SkeletonMetric />
          </div>
          <div className="grid grid-cols-1 gap-6 md:gap-5 lg:grid-cols-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </>
      ) : isListRoute ? (
        <div className="space-y-3">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}
      <span className="sr-only">Loading page...</span>
    </div>
  );
}

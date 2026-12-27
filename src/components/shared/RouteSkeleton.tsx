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

/**
 * Immediate frame-0 skeleton matching PublicLayout (navbar + article width)
 * so navigating Landing → Privacy / Terms / About / Contact never flashes blank.
 */
export function PublicRouteSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      className="bg-canvas text-ink min-h-screen"
    >
      <RouteProgressBar delayMs={0} />
      <header className="border-edge bg-canvas/85 sticky top-0 z-40 h-16 border-b backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-9 w-9 rounded-xl shadow-sm" />
            <span className="font-display text-ink text-xl font-bold tracking-tight">Rentive</span>
          </div>
          <div className="hidden items-center gap-6 lg:flex">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-14" />
          </div>
          <Skeleton className="h-9 w-24 rounded-xl" />
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6 sm:py-16">
        <div className="space-y-3">
          <Skeleton className="h-4 w-24 rounded-full" />
          <Skeleton className="h-9 w-2/3 max-w-md" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>
        <div className="border-edge bg-surface space-y-4 rounded-3xl border p-6 sm:p-8">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-5 w-52 pt-2" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-10/12" />
        </div>
      </main>
      <span className="sr-only">Loading page...</span>
    </div>
  );
}

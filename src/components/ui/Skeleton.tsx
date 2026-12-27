/**
 * Skeleton — shimmer loading placeholders matching card/list shapes.
 */

import { cn } from '@/lib/utils';

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'bg-skeleton relative overflow-hidden rounded-xl',
        'before:via-skeleton-shine before:absolute before:inset-0 before:-translate-x-full before:animate-[rentiveShimmer_1.6s_ease-in-out_infinite] before:bg-linear-to-r before:from-transparent before:to-transparent motion-reduce:before:hidden',
        className,
      )}
    />
  );
}

/**
 * Card-shaped skeleton for loading states.
 */
export function SkeletonCard({ className }: SkeletonProps) {
  return (
    <div
      className={cn('bg-surface border-edge space-y-4 rounded-2xl border p-5 shadow-sm', className)}
    >
      <div className="flex items-center gap-3">
        <Skeleton className="h-12 w-12 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
      <div className="flex items-center justify-between pt-2">
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-8 w-24 rounded-lg" />
      </div>
    </div>
  );
}

/**
 * List-item skeleton for table or list loading states.
 */
export function SkeletonRow({ className }: SkeletonProps) {
  return (
    <div className={cn('flex items-center gap-4 py-3', className)}>
      <Skeleton className="h-10 w-10 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-3 w-1/4" />
      </div>
      <Skeleton className="h-6 w-16 rounded-full" />
    </div>
  );
}

/**
 * Metric card skeleton.
 */
export function SkeletonMetric({ className }: SkeletonProps) {
  return (
    <div
      className={cn('bg-surface border-edge space-y-3 rounded-2xl border p-5 shadow-sm', className)}
    >
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-8 w-32" />
      <Skeleton className="h-3 w-16" />
    </div>
  );
}

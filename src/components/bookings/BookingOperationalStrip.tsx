import { Skeleton } from '@/components/ui';

interface BookingSummary {
  todayTotal: number;
  urgentCount: number;
  overdueReturns: number;
  overduePayments: number;
  pendingBalance: number;
}

interface BookingOperationalStripProps {
  summary: BookingSummary;
  currencySymbol: string;
  isLoading?: boolean;
  isError?: boolean;
  onJumpToTab: (tab: 'Active' | 'Upcoming') => void;
}

export function BookingOperationalStrip({
  summary,
  currencySymbol,
  isLoading = false,
  isError = false,
  onJumpToTab,
}: BookingOperationalStripProps) {
  return (
    <div className="bg-surface border-edge flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 shadow-xs sm:px-5 sm:py-3">
      <div className="flex shrink-0 flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-2">
        <span className="text-ink-muted text-[11px] font-semibold">Today</span>
        {isLoading ? (
          <Skeleton className="h-4.5 w-6 rounded" />
        ) : (
          <span className="text-ink text-sm font-extrabold tabular-nums">
            {isError ? '—' : summary.todayTotal}
          </span>
        )}
      </div>
      <div className="bg-edge h-6 w-px shrink-0 sm:h-4" />
      <button
        type="button"
        onClick={() => {
          if (isLoading || isError) return;
          if (summary.overdueReturns > 0) onJumpToTab('Active');
          else if (summary.overduePayments > 0) onJumpToTab('Upcoming');
        }}
        className={`flex shrink-0 flex-col items-center justify-center gap-0.5 py-1 sm:flex-row sm:gap-1.5 ${
          !isLoading && !isError && summary.urgentCount > 0 ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <span className="text-ink-muted text-[11px] font-semibold">Overdue</span>
        {isLoading ? (
          <Skeleton className="h-4.5 w-6 rounded" />
        ) : isError ? (
          <span className="text-ink-muted text-sm font-extrabold tabular-nums">—</span>
        ) : (
          <span
            className={`text-sm font-extrabold tabular-nums ${
              summary.urgentCount > 0 ? 'text-danger' : 'text-success'
            }`}
          >
            {summary.urgentCount}
          </span>
        )}
      </button>
      <div className="bg-edge h-6 w-px shrink-0 sm:h-4" />
      <div className="flex min-w-0 flex-auto flex-col items-end gap-0.5 sm:flex-row sm:items-center sm:justify-end sm:gap-1.5">
        <span className="text-ink-muted text-[11px] font-semibold">Due</span>
        {isLoading ? (
          <Skeleton className="h-4.5 w-14 rounded" />
        ) : isError ? (
          <span className="text-ink-muted text-sm font-extrabold tabular-nums">—</span>
        ) : (
          <span
            className={`max-w-full truncate text-sm font-extrabold tabular-nums ${
              summary.pendingBalance > 0 ? 'text-brand' : 'text-success'
            }`}
          >
            {currencySymbol}
            {summary.pendingBalance.toLocaleString('en-IN')}
          </span>
        )}
      </div>
    </div>
  );
}

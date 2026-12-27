import { motion } from 'motion/react';
import { AlertTriangle, ArrowRight, Loader2, RefreshCw, TrendingUp } from 'lucide-react';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '@/lib/motion';

export type RevenuePeriod = 'today' | 'week' | 'month' | 'year';

const PERIOD_LABELS: Record<RevenuePeriod, string> = {
  today: 'Today',
  week: 'Week',
  month: 'Month',
  year: 'Year',
};

interface RevenueMetricCardProps {
  period: RevenuePeriod;
  onPeriodChange: (period: RevenuePeriod) => void;
  data: Record<RevenuePeriod, { amount: string; growth: string; positive: boolean }>;
  receivablesAmount: string;
  openBalancesCount: number;
  depositsHeldAmount: string;
  isLoading?: boolean;
  isSlow?: boolean;
  retryCount?: number;
  isError?: boolean;
  onRetry?: () => void;
  onClickReceivables?: () => void;
}

/**
 * Signature Revenue Hero Card — intentionally dark indigo-to-charcoal in BOTH light and dark modes
 * per design system v2 (#1E1B4B → #171512 gradient, ivory text, brass signature details, indigo control).
 */
export function RevenueMetricCard({
  period,
  onPeriodChange,
  data,
  receivablesAmount,
  openBalancesCount,
  depositsHeldAmount,
  isLoading = false,
  isSlow = false,
  retryCount = 0,
  isError = false,
  onRetry,
  onClickReceivables,
}: RevenueMetricCardProps) {
  const active = data[period];

  return (
    <div className="group border-brand/25 relative flex min-h-44 flex-col justify-between overflow-hidden rounded-3xl border bg-linear-to-br from-[#1E1B4B] to-[#171512] p-6 text-[#F5F1E8] shadow-xl transition-all duration-300 md:min-h-36 md:rounded-2xl md:p-5 lg:min-h-40 lg:p-6">
      <div className="pointer-events-none absolute top-0 right-0 h-64 w-64 translate-x-1/3 -translate-y-1/3 rounded-full bg-[#818CF8]/15 blur-3xl transition-opacity duration-500 group-hover:opacity-100" />
      <div className="pointer-events-none absolute bottom-0 left-0 h-44 w-44 -translate-x-1/3 translate-y-1/3 rounded-full bg-[#E3B341]/10 blur-2xl" />

      <div className="z-10 flex items-start justify-between">
        <div className="flex gap-1 rounded-full border border-white/12 bg-black/25 p-1 backdrop-blur-md">
          {(Object.keys(PERIOD_LABELS) as RevenuePeriod[]).map((key) => {
            const isActive = period === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onPeriodChange(key)}
                className={`relative cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-bold tracking-wider transition-colors md:px-2.5 md:py-1 md:text-[10px] lg:px-3 lg:text-[11px] ${
                  isActive ? 'text-[#17132E]' : 'text-[#D6CFC2] hover:text-[#F5F1E8]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="dashboardRevenuePeriod"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full bg-[#A5B4FC] shadow-sm"
                  />
                )}
                <span className="relative z-10">{PERIOD_LABELS[key]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="z-10 mt-6 flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-[#D6CFC2]">Collected Revenue</p>

        {isLoading ? (
          <div className="space-y-3 py-1" role="status" aria-label="Loading revenue metrics">
            <div className="h-9 w-40 animate-pulse rounded-xl bg-white/10" />
            {isSlow && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-[#E3B341]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Waking up server, retrying…
                {retryCount > 0 ? ` (${retryCount}/3)` : ''}
              </p>
            )}
            <div className="mt-2 space-y-2 border-t border-white/10 pt-3">
              <div className="h-4 w-48 animate-pulse rounded bg-white/10" />
              <div className="h-3.5 w-44 animate-pulse rounded bg-white/10" />
            </div>
          </div>
        ) : isError ? (
          <div className="space-y-3 py-2" role="alert">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#FDA29B]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Could not load revenue metrics</span>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-[#F5F1E8] transition-colors hover:bg-white/20"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 lg:flex-nowrap">
              <motion.p
                key={period}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                className="min-w-0 text-[1.75rem] font-extrabold tracking-tight break-words text-[#F5F1E8] tabular-nums sm:text-4xl md:text-3xl lg:text-[2.25rem] xl:text-[2.5rem]"
              >
                {active.amount}
              </motion.p>
              <div
                className={`${
                  active.positive
                    ? 'border-[#1F5C3A] bg-[#123524] text-[#6EE7A8]'
                    : 'border-[#7A2E25] bg-[#3D1712] text-[#FDA29B]'
                } flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold`}
              >
                <TrendingUp className={`h-3.5 w-3.5 ${!active.positive && 'rotate-180'}`} />
                {active.growth}
              </div>
            </div>

            <div className="mt-2 space-y-1.5 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={onClickReceivables}
                className="flex min-h-9 w-full cursor-pointer items-center justify-between rounded-lg py-1.5 text-left text-xs transition-colors hover:text-[#E3B341]"
              >
                <span className="text-[#D6CFC2]">
                  Receivables{openBalancesCount > 0 ? ` (${openBalancesCount} open)` : ''}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-[#E3B341] tabular-nums">
                  {receivablesAmount}
                  <ArrowRight className="h-3 w-3" />
                </span>
              </button>
              <p className="text-[11px] text-[#B8AFA0] tabular-nums">
                Deposits held (refundable): {depositsHeldAmount}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import type { AnalyticsReportDto, AnalyticsTrendItem } from '@/types/api';

interface AnalyticsKpiGridProps {
  summary: AnalyticsReportDto['summary'];
  currencySymbol: string;
}

function TrendBadge({ trend }: { trend?: AnalyticsTrendItem }) {
  if (!trend) return null;
  const isNeutral = ['0%', 'Stable', 'New'].includes(trend.value);
  return (
    <span
      className={`flex items-center rounded px-2 py-0.5 text-[10px] font-bold ${
        isNeutral
          ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
          : trend.positive
            ? 'bg-green-50 text-green-600 dark:bg-green-950/60 dark:text-green-400'
            : 'text-danger bg-red-50 dark:bg-red-950/60 dark:text-red-400'
      }`}
    >
      {!isNeutral &&
        (trend.positive ? (
          <ArrowUpRight className="mr-0.5 h-3 w-3" />
        ) : (
          <ArrowDownRight className="mr-0.5 h-3 w-3" />
        ))}
      {trend.value}
    </span>
  );
}

export function AnalyticsKpiGrid({ summary, currencySymbol }: AnalyticsKpiGridProps) {
  const zero = formatCurrency(0, currencySymbol);

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-4 md:gap-3.5 lg:grid-cols-4 lg:gap-4">
        <div className="bg-surface border-edge space-y-2 rounded-2xl border p-5 shadow-sm md:p-4 lg:p-5">
          <div className="flex items-center justify-between">
            <span className="dark:text-ink-muted text-xs font-bold tracking-wider text-gray-400 capitalize">
              Collected Revenue
            </span>
            <TrendBadge trend={summary?.trends?.profit} />
          </div>
          <p className="text-ink text-2xl font-bold tracking-tight tabular-nums md:text-[22px] lg:text-[26px]">
            {summary?.grossRevenue || zero}
          </p>
          <span className="dark:text-ink-muted block text-[10px] font-semibold text-gray-400 uppercase">
            {summary?.totalProfit
              ? `Net ${summary.totalProfit} · ${summary.totalExpenses || zero} maint.`
              : 'Payments & deposit applied'}
          </span>
        </div>

        <div className="bg-surface border-edge space-y-2 rounded-2xl border p-5 shadow-sm md:p-4 lg:p-5">
          <div className="flex items-center justify-between">
            <span className="dark:text-ink-muted text-xs font-bold tracking-wider text-gray-400 capitalize">
              Receivables
            </span>
            {typeof summary?.openBalancesCount === 'number' && summary.openBalancesCount > 0 && (
              <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                {summary.openBalancesCount} open
              </span>
            )}
          </div>
          <p className="text-brand text-2xl font-bold tracking-tight tabular-nums md:text-[22px] lg:text-[26px]">
            {summary?.receivables || zero}
          </p>
          <span className="dark:text-ink-muted block text-[10px] font-semibold text-gray-400 uppercase">
            Unpaid balances due
          </span>
        </div>

        <div className="bg-surface border-edge space-y-2 rounded-2xl border p-5 shadow-sm md:p-4 lg:p-5">
          <div className="flex items-center justify-between">
            <span className="dark:text-ink-muted text-xs font-bold tracking-wider text-gray-400 capitalize">
              Avg. Util
            </span>
            <TrendBadge trend={summary?.trends?.utilization} />
          </div>
          <p className="text-ink text-2xl font-bold tracking-tight tabular-nums md:text-[22px] lg:text-[26px]">
            {summary?.avgUtil || '0%'}
          </p>
          <span className="dark:text-ink-muted block text-[10px] font-semibold text-gray-400 uppercase">
            {summary?.serviceTickets || '0 Active'} maint.
          </span>
        </div>

        <div className="bg-surface border-edge space-y-2 rounded-2xl border p-5 shadow-sm md:p-4 lg:p-5">
          <div className="flex items-center justify-between">
            <span className="dark:text-ink-muted text-xs font-bold tracking-wider text-gray-400 capitalize">
              Avg. Rental Term
            </span>
            <TrendBadge trend={summary?.trends?.avgRentalTerm} />
          </div>
          <p className="text-ink text-2xl font-bold tracking-tight tabular-nums md:text-[22px] lg:text-[26px]">
            {summary?.avgRentalTerm || '0 Days'}
          </p>
          <span className="dark:text-ink-muted block text-[10px] font-semibold text-gray-400 uppercase">
            Average loop cycle
          </span>
        </div>
      </div>

      <p className="text-ink-muted px-1 text-[11px] font-medium tabular-nums">
        Deposits held (refundable): {summary?.depositsHeld || zero} — excluded from revenue and profit.
      </p>
    </div>
  );
}

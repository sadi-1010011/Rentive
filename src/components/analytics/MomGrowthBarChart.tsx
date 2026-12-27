import { useMemo } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import type { AnalyticsMomRevenueItem } from '@/types/api';

interface MomGrowthBarChartProps {
  momRevenueData: AnalyticsMomRevenueItem[];
  avgMomGrowth?: string;
  currencySymbol: string;
}

export function MomGrowthBarChart({
  momRevenueData,
  avgMomGrowth,
  currencySymbol,
}: MomGrowthBarChartProps) {
  const maxRevenue = useMemo(
    () => (momRevenueData.length > 0 ? Math.max(...momRevenueData.map((d) => d.revenue)) : 0),
    [momRevenueData],
  );

  const isNegative = Boolean(avgMomGrowth?.includes('-'));

  return (
    <div className="bg-surface border-edge flex h-full flex-col rounded-2xl border p-4 shadow-sm transition-shadow hover:shadow-md sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-ink text-lg font-bold">Period over Period</h3>
          <p className="text-ink-muted mt-0.5 text-xs">Month-over-month revenue growth</p>
        </div>
        <div
          className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold whitespace-nowrap shadow-xs ${
            isNegative
              ? 'bg-danger-tint text-danger border-danger-border'
              : 'bg-brand-tint text-brand-text border-brand/25'
          }`}
        >
          {isNegative ? (
            <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
          )}{' '}
          {avgMomGrowth || '0% Avg'}
        </div>
      </div>

      <div className="no-scrollbar mt-8 flex h-44 items-end justify-between gap-1.5 overflow-x-auto sm:gap-3">
        {momRevenueData.map((item, idx) => {
          const height = maxRevenue > 0 ? (item.revenue / maxRevenue) * 100 : 0;
          const isCurrent = idx === momRevenueData.length - 1;
          return (
            <div
              key={item.month}
              className="group relative flex h-full flex-1 cursor-default flex-col items-center justify-end"
            >
              <div className="bg-surface-raised border-edge-strong text-ink pointer-events-none absolute top-0 z-10 mb-2 rounded-lg border px-2 py-1 text-[10px] font-bold whitespace-nowrap tabular-nums opacity-0 shadow-md transition-opacity duration-200 group-hover:opacity-100">
                {formatCurrency(item.revenue, currencySymbol)}
              </div>

              <div className="bg-surface-muted border-edge group-hover:bg-surface-subtle relative flex h-[85%] w-full max-w-12 items-end justify-center overflow-hidden rounded-t-xl border-b-2 transition-colors">
                <div
                  className={`w-full rounded-t-xl transition-all duration-700 ease-out group-hover:opacity-90 ${
                    isCurrent
                      ? 'bg-brand'
                      : 'bg-edge-strong/65 group-hover:bg-brand/60'
                  }`}
                  style={{ height: `${height}%` }}
                />
              </div>
              <span
                className={`mt-3 text-[10px] font-bold tracking-normal uppercase sm:tracking-widest ${
                  isCurrent ? 'text-brand-text' : 'text-ink-muted'
                }`}
              >
                {item.month}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

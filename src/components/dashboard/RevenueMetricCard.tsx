import { motion } from 'motion/react';
import { ArrowRight, TrendingUp } from 'lucide-react';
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
  onClickReceivables?: () => void;
}

export function RevenueMetricCard({
  period,
  onPeriodChange,
  data,
  receivablesAmount,
  openBalancesCount,
  depositsHeldAmount,
  onClickReceivables,
}: RevenueMetricCardProps) {
  const active = data[period];

  return (
    <div className="group hover:border-brand-accent/30 relative flex min-h-44 flex-col justify-between overflow-hidden rounded-3xl border border-[#2a2a2a] bg-linear-to-br from-[#111111] to-[#1a1a1a] p-6 text-white shadow-xl transition-all duration-500 md:min-h-36 md:rounded-2xl md:p-5 lg:min-h-40 lg:p-6">
      <div className="from-brand-accent/10 group-hover:from-brand-accent/20 pointer-events-none absolute top-0 right-0 h-64 w-64 translate-x-1/3 -translate-y-1/3 transform rounded-full bg-linear-to-bl to-transparent blur-3xl transition-all duration-500" />
      <div className="from-brand-accent/5 group-hover:from-brand-accent/10 pointer-events-none absolute bottom-0 left-0 h-48 w-48 -translate-x-1/3 translate-y-1/3 transform rounded-full bg-linear-to-tr to-transparent blur-2xl transition-all duration-500" />

      <div className="z-10 flex items-start justify-between">
        <div className="relative">
          <div className="flex gap-1 rounded-full border border-[#2a2a2a] bg-[#111111]/80 p-1 shadow-inner backdrop-blur-md">
            {(Object.keys(PERIOD_LABELS) as RevenuePeriod[]).map((key) => {
              const isActive = period === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onPeriodChange(key)}
                  className={`relative cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-bold tracking-wider transition-colors md:px-2.5 md:py-1 md:text-[10px] lg:px-3 lg:text-[11px] ${
                    isActive ? 'text-[#111111]' : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="dashboardRevenuePeriod"
                      transition={SPRING_SNAPPY}
                      className="from-brand-accent absolute inset-0 rounded-full bg-linear-to-r to-[#b3932e] shadow-md"
                    />
                  )}
                  <span className="relative z-10">{PERIOD_LABELS[key]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="z-10 mt-6 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium tracking-wide text-gray-400">Collected Revenue</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 lg:flex-nowrap">
          <motion.p
            key={period}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
            className="min-w-0 bg-linear-to-r from-white to-gray-300 bg-clip-text text-[1.75rem] font-extrabold tracking-tight text-transparent break-words tabular-nums drop-shadow-sm sm:text-4xl md:text-3xl lg:text-[2.25rem] xl:text-[2.5rem]"
          >
            {active.amount}
          </motion.p>
          <div
            className={`${
              active.positive
                ? 'border border-[#00e676]/20 bg-[#004d25]/80 text-[#00e676]'
                : 'border border-[#ff5252]/20 bg-[#4d0000]/80 text-[#ff5252]'
            } flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur-sm transition-all duration-300`}
          >
            <TrendingUp className={`h-3.5 w-3.5 ${!active.positive && 'rotate-180'}`} />
            {active.growth}
          </div>
        </div>

        <div className="mt-2 space-y-1.5 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={onClickReceivables}
            className="flex min-h-9 w-full cursor-pointer items-center justify-between rounded-lg py-1.5 text-left text-xs transition-colors hover:text-amber-300"
          >
            <span className="text-gray-400">
              Receivables{openBalancesCount > 0 ? ` (${openBalancesCount} open)` : ''}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-amber-300 tabular-nums">
              {receivablesAmount}
              <ArrowRight className="h-3 w-3" />
            </span>
          </button>
          <p className="text-[11px] text-gray-400 tabular-nums">
            Deposits held (refundable): {depositsHeldAmount}
          </p>
        </div>
      </div>
    </div>
  );
}

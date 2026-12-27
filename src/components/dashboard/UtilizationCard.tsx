import { motion } from 'motion/react';
import { TrendingUp } from 'lucide-react';
import { EASE_OUT_EXPO } from '@/lib/motion';

interface UtilizationCardProps {
  rentedPct: number;
  rentedCount: number;
  totalAssetsCount: number;
  trend: { growth: string; positive: boolean };
}

export function UtilizationCard({
  rentedPct,
  rentedCount,
  totalAssetsCount,
  trend,
}: UtilizationCardProps) {
  return (
    <>
      <div className="bg-surface border-edge text-ink flex items-center justify-between gap-4 rounded-2xl border p-4 shadow-sm md:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <div className="bg-brand-tint text-brand-text border-brand/20 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-ink-muted text-[10px] font-bold tracking-widest uppercase">
              Fleet Utilization
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-brand-text text-2xl font-extrabold tabular-nums">
                {rentedPct}%
              </span>
              <span className="text-ink-secondary text-xs font-semibold">{trend.growth}</span>
            </div>
          </div>
        </div>
        <div className="w-24 shrink-0">
          <div className="bg-surface-subtle h-2 w-full overflow-hidden rounded-full">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${rentedPct}%` }}
              transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
              className="bg-brand h-full rounded-full"
            />
          </div>
          <p className="text-ink-muted mt-1 text-right text-[10px] font-semibold whitespace-nowrap tabular-nums">
            {rentedCount}/{totalAssetsCount} booked
          </p>
        </div>
      </div>

      <div className="bg-surface border-edge text-ink group relative hidden h-full cursor-default flex-col justify-between overflow-hidden rounded-3xl border p-6 shadow-sm transition-all duration-500 hover:-translate-y-0.5 hover:shadow-md md:flex md:rounded-2xl md:p-5 lg:p-6">
        <div className="bg-brand-tint/60 pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full blur-3xl transition-transform duration-700 ease-in-out group-hover:scale-125" />

        <div className="relative z-10 flex items-start justify-between">
          <div className="bg-brand-tint text-brand-text border-brand/20 flex h-10 w-10 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105 lg:h-11 lg:w-11">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div className="bg-brand-tint border-brand/25 text-brand-text flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold">
            <span className="relative flex h-2 w-2">
              <span className="bg-brand absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:hidden" />
              <span className="bg-brand relative inline-flex h-2 w-2 rounded-full" />
            </span>
            Optimal
          </div>
        </div>

        <div className="relative z-10 mt-5 flex flex-col gap-2.5">
          <div>
            <p className="text-ink-muted mb-1 text-[11px] font-bold tracking-widest uppercase">
              Fleet Utilization
            </p>
            <div className="flex items-baseline gap-2">
              <p className="text-ink text-3xl font-extrabold tracking-tight tabular-nums lg:text-[2.25rem] xl:text-[2.5rem]">
                {rentedPct}%
              </p>
              <span
                className={`flex items-center text-xs font-semibold lg:text-sm ${
                  trend.positive ? 'text-success' : 'text-danger'
                }`}
              >
                <TrendingUp className={`mr-0.5 h-3 w-3 ${!trend.positive && 'rotate-180'}`} />{' '}
                {trend.growth}
              </span>
            </div>
          </div>
          <div className="bg-surface-subtle h-2 w-full overflow-hidden rounded-full">
            <div
              className="bg-brand group-hover:bg-brand-hover relative h-full overflow-hidden rounded-full transition-colors duration-300"
              style={{ width: `${rentedPct}%` }}
            />
          </div>
          <p className="text-ink-muted text-[11px] font-semibold tabular-nums">
            {rentedCount}/{totalAssetsCount} assets booked
          </p>
        </div>
      </div>
    </>
  );
}

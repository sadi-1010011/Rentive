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
      <div className="text-ink flex items-center justify-between gap-4 rounded-2xl border border-[#a8c1ff]/50 bg-linear-to-br from-[#e8eeff] to-[#d6e2ff] p-4 shadow-sm md:hidden dark:border-[#2d4375] dark:from-[#162038] dark:to-[#11192d] dark:text-[#e8eeff]">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-[#1a43e5] shadow-xs dark:bg-[#1e2d4f] dark:text-[#7da2ff]">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-widest text-[#1a43e5]/80 uppercase dark:text-[#9cb8ff]">
              Fleet Utilization
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-[#1a43e5] tabular-nums dark:text-[#7da2ff]">
                {rentedPct}%
              </span>
              <span className="text-xs font-semibold text-[#1a43e5]/80 dark:text-[#9cb8ff]">
                {trend.growth}
              </span>
            </div>
          </div>
        </div>
        <div className="w-24 shrink-0">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/60 dark:bg-white/10">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${rentedPct}%` }}
              transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
              className="h-full rounded-full bg-[#1a43e5] dark:bg-[#7da2ff]"
            />
          </div>
          <p className="mt-1 text-right text-[10px] font-semibold whitespace-nowrap text-[#1a43e5]/80 dark:text-[#9cb8ff]">
            {rentedCount}/{totalAssetsCount} booked
          </p>
        </div>
      </div>

      <div className="text-ink group relative hidden h-full cursor-default flex-col justify-between overflow-hidden rounded-3xl border border-[#a8c1ff]/50 bg-linear-to-br from-[#e8eeff] to-[#c2d3ff] p-6 shadow-sm transition-all duration-500 hover:-translate-y-1 hover:shadow-md md:flex md:rounded-2xl md:p-5 lg:p-6 dark:border-[#2d4375] dark:from-[#162038] dark:to-[#11192d] dark:text-[#e8eeff]">
        <div className="absolute -top-8 -right-8 h-40 w-40 rounded-full bg-white/50 blur-3xl transition-transform duration-700 ease-in-out group-hover:scale-150 dark:bg-[#7da2ff]/10" />

        <div className="relative z-10 flex items-start justify-between">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/60 bg-white/80 text-[#1a43e5] shadow-xs backdrop-blur-sm transition-transform duration-300 group-hover:scale-110 lg:h-11 lg:w-11 dark:border-[#2d4375] dark:bg-[#1e2d4f] dark:text-[#7da2ff]">
            <TrendingUp className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5" />
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-white/50 bg-white/60 px-2.5 py-1 text-[11px] font-bold text-[#1a43e5] shadow-xs backdrop-blur-md dark:border-[#2d4375] dark:bg-[#1e2d4f]/80 dark:text-[#7da2ff]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1a43e5] opacity-75 dark:bg-[#7da2ff]" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#1a43e5] dark:bg-[#7da2ff]" />
            </span>
            Optimal
          </div>
        </div>
        <div className="relative z-10 mt-5 flex flex-col gap-2.5">
          <div>
            <p className="mb-1 text-[11px] font-bold tracking-widest text-[#1a43e5]/80 uppercase dark:text-[#9cb8ff]">
              Fleet Utilization
            </p>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-extrabold tracking-tight text-[#1a43e5] tabular-nums lg:text-[2.25rem] xl:text-[2.5rem] dark:text-[#7da2ff]">
                {rentedPct}%
              </p>
              <span className="flex items-center text-xs font-semibold text-[#1a43e5]/70 lg:text-sm dark:text-[#9cb8ff]">
                <TrendingUp className={`mr-0.5 h-3 w-3 ${!trend.positive && 'rotate-180'}`} />{' '}
                {trend.growth}
              </span>
            </div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full border border-white/60 bg-white/50 dark:border-white/10 dark:bg-white/10">
            <div
              className="relative h-full overflow-hidden rounded-full bg-[#1a43e5] shadow-sm transition-colors duration-500 group-hover:bg-[#1536b8] dark:bg-[#7da2ff]"
              style={{ width: `${rentedPct}%` }}
            >
              <div className="absolute inset-0 h-full w-full -translate-x-full bg-linear-to-r from-transparent via-white/40 to-transparent transition-transform duration-1000 ease-in-out group-hover:translate-x-full" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

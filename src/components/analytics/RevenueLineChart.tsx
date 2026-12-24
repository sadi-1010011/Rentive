import { useState } from 'react';
import { motion } from 'motion/react';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { formatCurrency } from '@/lib/utils';
import type { AnalyticsRevenuePoint } from '@/types/api';

interface RevenueLineChartProps {
  revenueData: AnalyticsRevenuePoint[];
  ytdRevenue?: string;
  currencySymbol: string;
}

export function RevenueLineChart({
  revenueData,
  ytdRevenue,
  currencySymbol,
}: RevenueLineChartProps) {
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);

  const maxRevenue = revenueData.length > 0 ? Math.max(...revenueData.map((d) => d.value)) : 0;

  const xStep = revenueData.length > 1 ? 500 / (revenueData.length - 1) : 0;
  const points = revenueData.map((d, i) => {
    const y = maxRevenue > 0 ? 200 - (d.value / maxRevenue) * 160 : 200;
    return `${i * xStep} ${y}`;
  });

  const areaPath =
    points.length > 0
      ? `M 0 200 ${points.map((p) => `L ${p}`).join(' ')} L 500 200 Z`
      : 'M 0 200 L 500 200 Z';

  const linePath =
    points.length > 0
      ? `M ${points[0]} ${points
          .slice(1)
          .map((p) => `L ${p}`)
          .join(' ')}`
      : 'M 0 200 L 500 200';

  return (
    <div className="bg-surface border-edge space-y-6 rounded-2xl border p-4 shadow-sm sm:p-6 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-ink text-lg font-bold">Revenue Stream Index</h3>
          <p className="text-ink-subtle mt-0.5 text-xs">Gross collections monthly timeline</p>
        </div>
        <span className="bg-brand-tint text-brand border-brand/10 dark:border-brand-accent/30 shrink-0 rounded-full border px-3 py-1 text-xs font-bold whitespace-nowrap">
          {ytdRevenue || `YTD ${currencySymbol}0`}
        </span>
      </div>

      <div className="relative aspect-[5/2] w-full overflow-hidden pt-4">
        <svg viewBox="-10 -10 520 220" className="h-full w-full">
          <defs>
            <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {[50, 100, 150].map((yPos) => (
            <line
              key={yPos}
              x1="0"
              y1={yPos}
              x2="500"
              y2={yPos}
              stroke="currentColor"
              className="text-edge"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ))}

          <path d={areaPath} fill="url(#areaGrad)" />

          <motion.path
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.85, ease: EASE_OUT_EXPO }}
            d={linePath}
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points.map((pt, idx) => {
            const [cx, cy] = pt.split(' ');
            const isLast = idx === points.length - 1;
            const isHovered = hoveredPointIdx === idx;
            const pointData = revenueData[idx];
            return (
              <g key={pointData?.month || idx}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 6 : isLast ? 5 : 3.5}
                  fill={isHovered || isLast ? 'var(--color-brand)' : 'var(--color-brand-accent)'}
                  stroke="white"
                  strokeWidth="2"
                  tabIndex={0}
                  role="button"
                  aria-label={`${pointData?.month}: ${formatCurrency(Number(pointData?.value || 0), currencySymbol)}`}
                  className="cursor-pointer transition-all outline-none"
                  onMouseEnter={() => setHoveredPointIdx(idx)}
                  onMouseLeave={() => setHoveredPointIdx(null)}
                  onFocus={() => setHoveredPointIdx(idx)}
                  onBlur={() => setHoveredPointIdx(null)}
                  onClick={() => setHoveredPointIdx(hoveredPointIdx === idx ? null : idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setHoveredPointIdx(hoveredPointIdx === idx ? null : idx);
                    }
                  }}
                />
              </g>
            );
          })}
        </svg>
        <div className="text-ink-secondary dark:text-ink bg-surface-field border-edge absolute top-2 left-2 rounded-lg border px-2.5 py-1 text-[10px] font-bold tabular-nums shadow-xs">
          {hoveredPointIdx !== null && revenueData[hoveredPointIdx]
            ? `${revenueData[hoveredPointIdx].month}: ${formatCurrency(Number(revenueData[hoveredPointIdx].value), currencySymbol)}`
            : `Peak: ${formatCurrency(maxRevenue, currencySymbol)}`}
        </div>
      </div>

      <div className="dark:text-ink-muted flex justify-between gap-1 px-1 text-[10px] font-bold tracking-normal text-gray-400 uppercase sm:tracking-wider">
        {revenueData.map((d, idx) => (
          <span
            key={d.month}
            className={revenueData.length > 6 && idx % 2 === 1 ? 'hidden sm:inline' : undefined}
          >
            {d.month}
          </span>
        ))}
      </div>
    </div>
  );
}

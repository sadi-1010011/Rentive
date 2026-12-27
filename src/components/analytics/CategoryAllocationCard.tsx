import { motion } from 'motion/react';
import { Percent } from 'lucide-react';
import { getChartSeriesColor, groupChartSeries } from '@/constants/charts';
import { useThemeStore } from '@/hooks/useTheme';
import { EASE_OUT_EXPO } from '@/lib/motion';
import type { AnalyticsCategoryAllocation } from '@/types/api';

interface CategoryAllocationCardProps {
  categoryUtilization: AnalyticsCategoryAllocation[];
  optimizationInsight?: string;
}

export function CategoryAllocationCard({
  categoryUtilization,
  optimizationInsight,
}: CategoryAllocationCardProps) {
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const grouped = groupChartSeries(categoryUtilization, (percentage, count) => ({
    name: `Other (${count})`,
    percentage,
    color: '',
  }));

  const colonIdx = optimizationInsight ? optimizationInsight.indexOf(':') : -1;
  const insightTitle =
    colonIdx >= 0 ? optimizationInsight!.slice(0, colonIdx).trim() : 'Optimization Insight';
  const insightBody =
    colonIdx >= 0 ? optimizationInsight!.slice(colonIdx + 1).trim() : optimizationInsight || '';

  return (
    <div className="bg-surface border-edge space-y-6 rounded-2xl border p-6 shadow-sm">
      <div>
        <h3 className="text-ink text-lg font-bold">Asset Class Allocation</h3>
        <p className="text-ink-muted mt-0.5 text-xs">Fleet distribution yield indicators</p>
      </div>

      <div className="space-y-4">
        {grouped.length === 0 ? (
          <p className="border-edge bg-surface-muted/60 text-ink-muted rounded-xl border border-dashed p-4 text-center text-xs italic">
            No asset categories available yet.
          </p>
        ) : (
          grouped.map((cat, idx) => {
            const barColor = getChartSeriesColor(idx, resolvedTheme);
            return (
              <div key={cat.name} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-ink-secondary flex min-w-0 items-center gap-2 font-bold">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: barColor }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{cat.name}</span>
                  </span>
                  <span className="text-ink shrink-0 font-bold tabular-nums">
                    {cat.percentage}%
                  </span>
                </div>
                <div className="bg-surface-subtle h-2 w-full overflow-hidden rounded-full">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${cat.percentage}%` }}
                    transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
                    className="h-2 rounded-full"
                    style={{ backgroundColor: barColor }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {insightBody && (
        <div className="bg-accent-tint border-accent/30 flex items-start gap-3 rounded-xl border p-4 text-xs">
          <Percent className="text-accent mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="text-ink-secondary leading-relaxed">
            <strong className="text-accent">{insightTitle}:</strong> {insightBody}
          </p>
        </div>
      )}
    </div>
  );
}

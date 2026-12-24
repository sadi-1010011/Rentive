import { motion } from 'motion/react';
import { Percent } from 'lucide-react';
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
  const colonIdx = optimizationInsight ? optimizationInsight.indexOf(':') : -1;
  const insightTitle =
    colonIdx >= 0 ? optimizationInsight!.slice(0, colonIdx).trim() : 'Optimization Insight';
  const insightBody =
    colonIdx >= 0 ? optimizationInsight!.slice(colonIdx + 1).trim() : optimizationInsight || '';

  return (
    <div className="bg-surface border-edge space-y-6 rounded-2xl border p-6 shadow-sm">
      <div>
        <h3 className="text-ink text-lg font-bold">Asset Class Allocation</h3>
        <p className="text-ink-subtle mt-0.5 text-xs">Fleet distribution yield indicators</p>
      </div>

      <div className="space-y-4">
        {categoryUtilization.length === 0 ? (
          <p className="border-edge bg-surface-muted/60 text-ink-muted rounded-xl border border-dashed p-4 text-center text-xs italic">
            No asset categories available yet.
          </p>
        ) : (
          categoryUtilization.map((cat) => (
            <div key={cat.name} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-secondary min-w-0 truncate font-bold">{cat.name}</span>
                <span className="text-brand shrink-0 font-bold tabular-nums">
                  {cat.percentage}%
                </span>
              </div>
              <div className="bg-surface-subtle h-2 w-full overflow-hidden rounded-full">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${cat.percentage}%` }}
                  transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
                  className={`h-2 rounded-full ${cat.color}`}
                />
              </div>
            </div>
          ))
        )}
      </div>

      {insightBody && (
        <div className="bg-brand-tint dark:bg-brand-accent/12 border-brand/10 dark:border-brand-accent/25 flex items-start gap-3 rounded-xl border p-4 text-xs">
          <Percent className="text-brand mt-0.5 h-5 w-5 shrink-0" />
          <p className="leading-relaxed text-[#5c4300] dark:text-[#e8d9a8]">
            <strong>{insightTitle}:</strong> {insightBody}
          </p>
        </div>
      )}
    </div>
  );
}

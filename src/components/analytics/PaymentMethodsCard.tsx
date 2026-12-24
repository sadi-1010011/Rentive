import { motion } from 'motion/react';
import { EASE_OUT_EXPO } from '@/lib/motion';
import type { AnalyticsPaymentMethodItem } from '@/types/api';

interface PaymentMethodsCardProps {
  paymentMethodsData: AnalyticsPaymentMethodItem[];
}

export function PaymentMethodsCard({ paymentMethodsData }: PaymentMethodsCardProps) {
  return (
    <div className="bg-surface border-edge flex h-full flex-col rounded-2xl border p-6 shadow-sm transition-shadow hover:shadow-md">
      <div>
        <h3 className="text-ink text-lg font-bold">Payment Methods</h3>
        <p className="text-ink-subtle mt-0.5 text-xs">Revenue distribution by channel</p>
      </div>
      <div className="mt-8 flex flex-1 flex-col justify-center space-y-6">
        {paymentMethodsData.length === 0 ? (
          <p className="border-edge bg-surface-muted/60 text-ink-muted rounded-xl border border-dashed p-6 text-center text-xs italic">
            No payment channel data recorded in this period.
          </p>
        ) : (
          paymentMethodsData.map((pm) => (
            <div key={pm.method} className="group cursor-default space-y-2">
              <div className="flex items-end justify-between gap-2 text-sm">
                <span className="text-ink flex min-w-0 items-center gap-2 font-semibold">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full shadow-sm ${pm.color}`} />
                  <span className="truncate">{pm.method}</span>
                </span>
                <div className="flex shrink-0 items-baseline gap-3 text-right">
                  <span className="text-ink font-bold tabular-nums">{pm.amount}</span>
                  <span className="dark:text-ink-muted inline-block w-8 text-right text-[11px] font-bold text-gray-400">
                    {pm.percentage}%
                  </span>
                </div>
              </div>
              <div className="bg-surface-muted dark:bg-surface-subtle h-2 w-full overflow-hidden rounded-full shadow-inner">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pm.percentage}%` }}
                  transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
                  className={`h-full rounded-full ${pm.color} shadow-sm`}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

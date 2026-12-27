import { motion } from 'motion/react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { COMPARISON_POINTS } from '@/constants/marketing';
import { EASE_OUT_EXPO, VIEWPORT_ONCE } from '@/lib/motion';

export function ComparisonSection() {
  return (
    <section className="border-edge bg-surface-alt border-y py-16 sm:py-18 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="text-brand-text mb-2 text-xs font-bold tracking-widest uppercase">
            Why Operators Switch
          </p>
          <h2 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-[2rem] lg:text-[2.15rem]">
            Replace guesswork with calm control.
          </h2>
          <p className="text-ink-secondary mt-3 text-sm sm:text-base">
            Every hour spent chasing pending balances or fixing overlapping bookings is revenue left
            on the table.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.38, ease: EASE_OUT_EXPO }}
            className="bg-surface border-edge hover:border-edge-strong rounded-2xl border p-6 transition-[transform,box-shadow,border-color] duration-150 hover:-translate-y-0.5 hover:shadow-md sm:p-8"
          >
            <div className="mb-6 flex items-center gap-2.5">
              <span className="bg-danger/10 text-danger flex h-8 w-8 items-center justify-center rounded-lg">
                <XCircle className="h-4.5 w-4.5" />
              </span>
              <h3 className="font-display text-ink text-lg font-bold">Without Rentive</h3>
            </div>
            <ul className="space-y-4">
              {COMPARISON_POINTS.without.map((point) => (
                <li key={point} className="text-ink-secondary flex items-start gap-3 text-sm">
                  <XCircle className="text-danger/70 mt-0.5 h-4 w-4 shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.38, delay: 0.06, ease: EASE_OUT_EXPO }}
            className="bg-brand-tint border-brand/30 rounded-2xl border p-6 shadow-sm transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-md sm:p-8"
          >
            <div className="mb-6 flex items-center gap-2.5">
              <span className="bg-brand text-brand-contrast flex h-8 w-8 items-center justify-center rounded-lg">
                <CheckCircle2 className="h-4.5 w-4.5" />
              </span>
              <h3 className="font-display text-ink text-lg font-bold">With Rentive</h3>
            </div>
            <ul className="space-y-4">
              {COMPARISON_POINTS.with.map((point) => (
                <li
                  key={point}
                  className="text-ink flex items-start gap-3 text-sm font-medium"
                >
                  <CheckCircle2 className="text-success mt-0.5 h-4 w-4 shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

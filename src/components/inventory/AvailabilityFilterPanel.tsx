import { forwardRef } from 'react';
import { motion } from 'motion/react';
import { Calendar, X } from 'lucide-react';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { formatDate, parseLocalDate } from '@/lib/utils';

interface AvailabilityFilterPanelProps {
  from: string;
  to: string;
  onFromChange: (val: string) => void;
  onToChange: (val: string) => void;
  onClose: () => void;
}

export const AvailabilityFilterPanel = forwardRef<HTMLDivElement, AvailabilityFilterPanelProps>(
  function AvailabilityFilterPanel({ from, to, onFromChange, onToChange, onClose }, ref) {
    return (
      <motion.div
        ref={ref}
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        exit={{ opacity: 0, height: 0 }}
        transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
        className="overflow-hidden"
      >
        <div className="bg-surface border-edge relative mb-2 overflow-hidden rounded-2xl border p-5 shadow-sm">
          <div className="from-brand-accent/10 pointer-events-none absolute top-0 right-0 h-32 w-32 translate-x-1/3 -translate-y-1/3 transform rounded-full bg-linear-to-bl to-transparent blur-2xl" />

          <button
            type="button"
            onClick={onClose}
            className="hover:bg-surface-muted dark:text-ink-muted dark:hover:text-ink absolute top-3 right-3 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-gray-400 transition-colors hover:text-gray-600"
            title="Close"
            aria-label="Close availability filter"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="mb-5 flex items-center gap-3">
            <div className="bg-brand-tint text-brand flex h-10 w-10 items-center justify-center rounded-full shadow-inner">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-ink text-sm font-bold">Check Asset Availability</h3>
              <p className="dark:text-ink-muted mt-0.5 text-[11px] font-semibold text-gray-500">
                Filter out assets that are booked during this period
              </p>
            </div>
          </div>

          <div className="bg-surface dark:bg-surface-muted border-edge hover:border-brand relative z-10 flex flex-col gap-3 rounded-2xl border p-4 shadow-sm transition-colors sm:flex-row sm:gap-4">
            <div className="relative flex min-w-0 flex-1 flex-col gap-1">
              <label
                htmlFor="avail-start-date"
                className="text-ink-subtle text-[10px] font-bold tracking-wider uppercase"
              >
                Start Date
              </label>
              <div className="text-ink flex min-w-0 items-center gap-2 text-sm font-semibold">
                <Calendar className="text-brand h-4 w-4 shrink-0" />
                <span
                  className={`truncate ${from ? '' : 'dark:text-ink-muted font-normal text-gray-400'}`}
                >
                  {from ? formatDate(parseLocalDate(from)) : 'Select Date'}
                </span>
              </div>
              <input
                id="avail-start-date"
                type="date"
                value={from}
                onChange={(e) => onFromChange(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
            <div className="bg-edge h-px w-full sm:h-auto sm:w-px" />
            <div className="relative flex min-w-0 flex-1 flex-col gap-1">
              <label
                htmlFor="avail-end-date"
                className="text-ink-subtle text-[10px] font-bold tracking-wider uppercase"
              >
                End Date
              </label>
              <div className="text-ink flex min-w-0 items-center gap-2 text-sm font-semibold">
                <Calendar className="text-brand h-4 w-4 shrink-0" />
                <span
                  className={`truncate ${to ? '' : 'dark:text-ink-muted font-normal text-gray-400'}`}
                >
                  {to ? formatDate(parseLocalDate(to)) : 'Select Date'}
                </span>
              </div>
              <input
                id="avail-end-date"
                type="date"
                value={to}
                min={from}
                onChange={(e) => onToChange(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
          </div>
        </div>
      </motion.div>
    );
  },
);

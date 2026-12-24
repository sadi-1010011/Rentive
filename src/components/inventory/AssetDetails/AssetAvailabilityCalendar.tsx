import { useState } from 'react';
import { CheckCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui';
import { toLocalDateKey } from '@/lib/utils';
import type { Booking, MaintenanceLog } from '@/types';

interface AssetAvailabilityCalendarProps {
  assetBookings: Booking[];
  maintenanceLogs: MaintenanceLog[];
  onBookSelectedRange: (startDateKey: string, endDateKey: string) => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

export function AssetAvailabilityCalendar({
  assetBookings,
  maintenanceLogs,
  onBookSelectedRange,
}: AssetAvailabilityCalendarProps) {
  const [selectedDates, setSelectedDates] = useState<number[]>([]);
  const [calendarDate, setCalendarDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = toLocalDateKey();

  const getDateStatus = (day: number): 'Available' | 'Rented' | 'Maintenance' | 'Past' => {
    const checkKey = toLocalDateKey(new Date(year, month, day));

    const pendingMaint = maintenanceLogs.find(
      (log) => toLocalDateKey(log.rawDate || log.date) === checkKey && log.status !== 'Completed',
    );
    if (pendingMaint) return 'Maintenance';

    for (const b of assetBookings) {
      if (b.status === 'Completed') continue;
      const startKey = toLocalDateKey(b.rawStartDate || b.startDate);
      const endKey = toLocalDateKey(b.rawEndDate || b.endDate);
      if (startKey && endKey && checkKey >= startKey && checkKey <= endKey) {
        return 'Rented';
      }
    }

    if (checkKey < todayKey) return 'Past';
    return 'Available';
  };

  const handleDateClick = (date: number) => {
    if (getDateStatus(date) !== 'Available') return;

    if (selectedDates.length === 0 || selectedDates.length > 1) {
      setSelectedDates([date]);
      return;
    }

    const first = selectedDates[0];
    if (date === first) {
      setSelectedDates([]);
      return;
    }

    const start = Math.min(first, date);
    const end = Math.max(first, date);

    for (let i = start; i <= end; i++) {
      if (getDateStatus(i) !== 'Available') {
        setSelectedDates([date]);
        return;
      }
    }

    setSelectedDates(Array.from({ length: end - start + 1 }, (_, i) => start + i));
  };

  return (
    <div className="bg-surface border-edge space-y-6 rounded-2xl border p-4 shadow-sm sm:p-6">
      <div className="border-edge flex items-center justify-between border-b pb-4">
        <h3 className="text-ink text-lg font-bold">
          {calendarDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
        </h3>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => {
              setSelectedDates([]);
              setCalendarDate(new Date(year, month - 1, 1));
            }}
            className="hover:bg-surface-muted text-ink-subtle dark:text-ink-secondary cursor-pointer rounded p-1.5 transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => {
              setSelectedDates([]);
              setCalendarDate(new Date(year, month + 1, 1));
            }}
            className="hover:bg-surface-muted text-ink-subtle dark:text-ink-secondary cursor-pointer rounded p-1.5 transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs font-medium">
        <div className="flex items-center gap-1.5">
          <span className="bg-surface dark:bg-surface-muted border-edge h-3.5 w-3.5 rounded-sm border" />
          <span className="text-ink-subtle">Available</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-sm border border-[#f3ead3] bg-[#fffbf2] dark:border-amber-800 dark:bg-amber-950/60" />
          <span className="text-ink-subtle">Booked</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-sm border border-[#fbe0e0] bg-[#fff5f5] dark:border-red-800 dark:bg-red-950/60" />
          <span className="text-ink-subtle">Maintenance</span>
        </div>
      </div>

      <div>
        <div className="mb-2 grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((day) => (
            <div key={day} className="text-ink-muted py-1 text-xs font-semibold uppercase">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {Array.from({ length: firstDayOffset }).map((_, i) => (
            <div key={`empty-${i}`} className="aspect-square" />
          ))}

          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((date) => {
            const status = getDateStatus(date);
            const isUnavailable = status !== 'Available';
            const isSelected = selectedDates.includes(date);

            let statusClass =
              'bg-surface dark:bg-surface-muted hover:border-edge-strong border border-edge text-ink';
            let tooltip: string = status;

            if (status === 'Rented') {
              statusClass =
                'bg-[#fffbf2] dark:bg-amber-950/50 border-[#f3ead3] dark:border-amber-800 text-warning dark:text-amber-300 font-bold';
            } else if (status === 'Maintenance') {
              statusClass =
                'bg-[#fff5f5] dark:bg-red-950/50 border-[#fbe0e0] dark:border-red-800 text-[#912f2f] dark:text-red-300 font-bold';
            } else if (status === 'Past') {
              statusClass =
                'bg-[#fcfbf9] dark:bg-surface-alt border-edge dark:border-[#22211d] text-[#c5c1b7] dark:text-[#4a473f] pointer-events-none';
              tooltip = 'Past Date';
            }

            if (isSelected) {
              statusClass =
                'bg-brand border-brand text-brand-contrast font-bold shadow-md transform scale-[1.02] z-10';
              tooltip = 'Selected for booking';
            }

            return (
              <button
                key={date}
                type="button"
                disabled={isUnavailable}
                onClick={() => handleDateClick(date)}
                className={`flex aspect-square items-center justify-center rounded-lg text-xs transition-all sm:text-sm ${
                  !isUnavailable
                    ? 'hover:bg-surface-muted dark:hover:bg-surface-subtle cursor-pointer'
                    : ''
                } ${statusClass}`}
                title={tooltip}
              >
                {date}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#e2f0e3] bg-[#f8fdf8] p-4 text-sm dark:border-green-900/50 dark:bg-green-950/40">
        <CheckCircle className="text-success mt-0.5 h-5 w-5 shrink-0 dark:text-green-400" />
        <p className="text-success leading-relaxed dark:text-green-300">
          <strong className="font-semibold">Tip:</strong> You can select multiple consecutive
          available dates to create a booking cycle directly from this view.
        </p>
      </div>

      {selectedDates.length > 0 && (
        <div className="border-edge animate-slideUp border-t pt-4">
          <div className="bg-surface-muted border-edge-strong flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
            <div className="min-w-0">
              <span className="text-ink-subtle block text-xs font-semibold tracking-wider uppercase">
                Selected Duration
              </span>
              <strong className="text-ink">
                {selectedDates.length} {selectedDates.length === 1 ? 'Day' : 'Days'}
              </strong>
            </div>
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                const sorted = [...selectedDates].sort((a, b) => a - b);
                const startObj = new Date(year, month, sorted[0]);
                const endObj = new Date(year, month, sorted[sorted.length - 1]);
                onBookSelectedRange(toLocalDateKey(startObj), toLocalDateKey(endObj));
                setSelectedDates([]);
              }}
              className="dark:bg-brand dark:hover:bg-brand-hover shrink-0 bg-[#111111] hover:bg-black"
            >
              Book Selected
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Calendar as CalendarIcon } from 'lucide-react';
import { Button } from '@/components/ui';
import { formatDate, getInclusiveRentalDays } from '@/lib/utils';

interface DateRangePickerModalProps {
  isOpen: boolean;
  startDate: string;
  endDate: string;
  currentMonthView: Date;
  onMonthChange: (nextMonth: Date) => void;
  onChangeRange: (start: string, end: string) => void;
  onClose: () => void;
}

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export function DateRangePickerModal({
  isOpen,
  startDate,
  endDate,
  currentMonthView,
  onMonthChange,
  onChangeRange,
  onClose,
}: DateRangePickerModalProps) {
  const calendarRef = useRef<HTMLDivElement>(null);
  const [isSelectingEndDate, setIsSelectingEndDate] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';

    const timer = setTimeout(() => {
      calendarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const year = currentMonthView.getFullYear();
  const month = currentMonthView.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const startD = new Date(startDate);
  startD.setHours(0, 0, 0, 0);
  const endD = new Date(endDate);
  endD.setHours(0, 0, 0, 0);

  const durationDays = getInclusiveRentalDays(startDate, endDate);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select booking dates"
      className="bg-surface-alt/80 fixed inset-0 z-100 backdrop-blur-sm"
    >
      <div
        ref={calendarRef}
        className="bg-surface animate-slideUp mx-auto flex h-dvh max-w-2xl flex-col shadow-2xl"
      >
        <header className="border-edge flex shrink-0 items-center justify-between border-b px-4 py-3 md:px-6 md:py-4">
          <button
            type="button"
            aria-label="Close calendar picker"
            onClick={onClose}
            className="hover:bg-surface-subtle text-brand -ml-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-brand text-lg font-bold sm:text-xl">Select Dates</h1>
          <div className="w-9" />
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center justify-between gap-2.5 sm:justify-start sm:gap-4">
              <h2 className="text-ink truncate text-lg font-bold sm:text-2xl">
                {currentMonthView.toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </h2>
              <div className="border-edge bg-surface-alt flex shrink-0 gap-1 rounded-full border p-1">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => onMonthChange(new Date(year, month - 1, 1))}
                  className="text-ink hover:bg-surface flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all hover:shadow-sm"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => onMonthChange(new Date(year, month + 1, 1))}
                  className="text-ink hover:bg-surface flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all hover:shadow-sm"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const yday = new Date();
                  yday.setDate(yday.getDate() - 1);
                  onMonthChange(new Date(yday.getFullYear(), yday.getMonth(), 1));
                  const dateStr = formatDate(yday);
                  onChangeRange(dateStr, formatDate(new Date()));
                  setIsSelectingEndDate(false);
                }}
                className="border-edge-strong text-ink-secondary bg-surface hover:bg-surface-muted shrink-0 cursor-pointer rounded-full border px-3 py-2 text-xs font-bold transition-colors"
              >
                Yesterday
              </button>
              <button
                type="button"
                onClick={() => {
                  const todayDate = new Date();
                  onMonthChange(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1));
                  const dateStr = formatDate(todayDate);
                  onChangeRange(dateStr, dateStr);
                  setIsSelectingEndDate(true);
                }}
                className="border-edge-strong text-ink bg-surface hover:bg-surface-muted shrink-0 cursor-pointer rounded-full border px-3.5 py-2 text-xs font-bold transition-colors"
              >
                Today
              </button>
            </div>
          </div>

          <div className="text-ink-subtle mb-2 grid grid-cols-7 text-center text-xs font-bold">
            {WEEKDAY_LETTERS.map((day, idx) => (
              <div key={`${day}-${idx}`}>{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-2 text-center text-sm font-semibold tabular-nums">
            {Array.from({ length: firstDayOffset }).map((_, i) => (
              <div key={`blank-${i}`} className="h-11 sm:h-12" />
            ))}

            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1;
              const cellDate = new Date(year, month, day);
              const isPast = cellDate < today;

              const isSelectedRange =
                !isNaN(startD.getTime()) &&
                !isNaN(endD.getTime()) &&
                cellDate >= startD &&
                cellDate <= endD;
              const isStart = !isNaN(startD.getTime()) && cellDate.getTime() === startD.getTime();
              const isEnd = !isNaN(endD.getTime()) && cellDate.getTime() === endD.getTime();

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    const dateStr = formatDate(cellDate);
                    if (!isSelectingEndDate || cellDate < startD) {
                      onChangeRange(dateStr, dateStr);
                      setIsSelectingEndDate(true);
                    } else {
                      onChangeRange(startDate, dateStr);
                      setIsSelectingEndDate(false);
                    }
                  }}
                  className={`relative flex h-11 cursor-pointer items-center justify-center sm:h-12 ${
                    isSelectedRange ? 'bg-brand-tint' : ''
                  } ${isStart ? 'rounded-l-full' : ''} ${isEnd ? 'rounded-r-full' : ''}`}
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition-all sm:h-10 sm:w-10 ${
                      isStart || isEnd
                        ? 'bg-brand text-brand-contrast font-bold shadow-md'
                        : isSelectedRange
                          ? 'text-brand font-bold'
                          : isPast
                            ? 'text-ink-muted hover:bg-surface-muted'
                            : 'text-ink hover:bg-surface-muted'
                    }`}
                  >
                    {day}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-surface/95 border-edge flex shrink-0 flex-col justify-between gap-3 border-t px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:flex-row sm:items-center md:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <div className="flex items-center gap-1.5">
              <CalendarIcon className="text-brand h-3.5 w-3.5" />
              <span className="text-ink-subtle tabular-nums">
                <strong className="text-ink">{startDate}</strong> &rarr;{' '}
                <strong className="text-ink">{endDate}</strong>
              </span>
            </div>
            <span className="bg-brand-tint text-brand border-brand/20 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
              {durationDays} Day{durationDays !== 1 ? 's' : ''}
            </span>
          </div>

          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={onClose}
            className="w-full sm:w-auto sm:min-w-40"
          >
            Apply Selection
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

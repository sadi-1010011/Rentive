import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Calendar as CalendarIcon, Clock } from 'lucide-react';
import { Button } from '@/components/ui';
import {
  applyDurationPreset,
  calculateBillableDuration,
  formatShopRange,
  getDefaultPickupReturn,
  getShopDateKey,
  getTimezoneLabel,
  resolveShopTimezone,
  safeParseShopLocalToUtcIso,
  type DurationPreset,
} from '@/lib/domain';
import { formatDate, parseLocalDate } from '@/lib/utils';

interface DateRangePickerModalProps {
  isOpen: boolean;
  startDate: string;
  endDate: string;
  pickupTime?: string;
  returnTime?: string;
  timezone?: string | null;
  currentMonthView: Date;
  onMonthChange: (nextMonth: Date) => void;
  onChangeRange: (
    start: string,
    end: string,
    times?: { pickupTime: string; returnTime: string },
  ) => void;
  onClose: () => void;
}

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

const PRESETS: Array<{ id: Exclude<DurationPreset, 'custom'>; label: string }> = [
  { id: '4h', label: '+4h' },
  { id: '12h', label: '+12h' },
  { id: '1d', label: '+1 day' },
  { id: '2d', label: '+2 days' },
];

function toDateKeyInput(dateStr: string, tz: string): string {
  const trimmed = (dateStr || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = parseLocalDate(trimmed);
  if (isNaN(parsed.getTime())) return getShopDateKey(new Date(), tz);
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
}

export function DateRangePickerModal({
  isOpen,
  startDate,
  endDate,
  pickupTime = '10:00',
  returnTime = '10:00',
  timezone,
  currentMonthView,
  onMonthChange,
  onChangeRange,
  onClose,
}: DateRangePickerModalProps) {
  const calendarRef = useRef<HTMLDivElement>(null);
  const [isSelectingEndDate, setIsSelectingEndDate] = useState(false);
  const [activePreset, setActivePreset] = useState<DurationPreset>('custom');
  const [localPickupTime, setLocalPickupTime] = useState(pickupTime);
  const [localReturnTime, setLocalReturnTime] = useState(returnTime);

  const tz = resolveShopTimezone(timezone).timezone;
  const tzLabel = getTimezoneLabel(tz);

  useEffect(() => {
    if (isOpen) {
      setLocalPickupTime(pickupTime || '10:00');
      setLocalReturnTime(returnTime || '10:00');
      setActivePreset('custom');
    }
  }, [isOpen, pickupTime, returnTime]);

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

  const startKey = toDateKeyInput(startDate, tz);
  const endKey = toDateKeyInput(endDate, tz);

  const parsedPickup = useMemo(
    () => safeParseShopLocalToUtcIso(startKey, localPickupTime, tz),
    [startKey, localPickupTime, tz],
  );
  const parsedReturn = useMemo(
    () => safeParseShopLocalToUtcIso(endKey, localReturnTime, tz),
    [endKey, localReturnTime, tz],
  );

  const validationError = useMemo(() => {
    if (parsedPickup.error) return `Pickup: ${parsedPickup.error}`;
    if (parsedReturn.error) return `Return: ${parsedReturn.error}`;
    if (parsedPickup.iso && parsedReturn.iso) {
      if (new Date(parsedReturn.iso).getTime() <= new Date(parsedPickup.iso).getTime()) {
        return 'Return date & time must be after pickup date & time.';
      }
    }
    return null;
  }, [parsedPickup, parsedReturn]);

  const duration = useMemo(() => {
    if (!parsedPickup.iso || !parsedReturn.iso || validationError) return null;
    return calculateBillableDuration(parsedPickup.iso, parsedReturn.iso);
  }, [parsedPickup.iso, parsedReturn.iso, validationError]);

  if (!isOpen) return null;

  const year = currentMonthView.getFullYear();
  const month = currentMonthView.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const startD = parseLocalDate(startDate);
  startD.setHours(0, 0, 0, 0);
  const endD = parseLocalDate(endDate);
  endD.setHours(0, 0, 0, 0);

  const emitChange = (s: string, e: string, pTime: string, rTime: string) => {
    onChangeRange(s, e, { pickupTime: pTime, returnTime: rTime });
  };

  const handlePreset = (preset: Exclude<DurationPreset, 'custom'>) => {
    const baseIso = parsedPickup.iso;
    if (!baseIso) return;
    const applied = applyDurationPreset(baseIso, preset, tz);
    const formattedEnd = formatDate(parseLocalDate(applied.returnDate));
    setLocalReturnTime(applied.returnTime);
    setActivePreset(preset);
    setIsSelectingEndDate(false);
    emitChange(startDate, formattedEnd, localPickupTime, applied.returnTime);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select booking date and time"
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
          <div className="text-center">
            <h1 className="text-brand text-lg font-bold sm:text-xl">Pickup &amp; Return</h1>
            <p className="text-ink-muted text-[11px] font-medium">
              Shop time: {tz} ({tzLabel})
            </p>
          </div>
          <div className="w-9" />
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 md:px-6 md:py-5">
          {/* Quick Presets */}
          <div className="space-y-2">
            <span className="text-ink-muted block text-[10px] font-bold tracking-wider uppercase">
              Quick Duration Presets
            </span>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePreset(preset.id)}
                  className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    activePreset === preset.id
                      ? 'bg-brand text-brand-contrast border-brand shadow-xs'
                      : 'bg-surface border-edge-strong text-ink hover:border-brand'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActivePreset('custom')}
                className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  activePreset === 'custom'
                    ? 'bg-brand-tint text-brand border-brand/40'
                    : 'bg-surface border-edge-strong text-ink-secondary hover:border-brand'
                }`}
              >
                Custom
              </button>
            </div>
          </div>

          {/* Exact Time Inputs */}
          <div className="bg-surface-field border-edge grid grid-cols-1 gap-3 rounded-2xl border p-3.5 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="wizard-pickup-time"
                className="text-ink-muted flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase"
              >
                <Clock className="text-brand h-3.5 w-3.5" />
                Pickup Time ({startDate})
              </label>
              <input
                id="wizard-pickup-time"
                type="time"
                value={localPickupTime}
                onChange={(e) => {
                  const next = e.target.value;
                  setLocalPickupTime(next);
                  setActivePreset('custom');
                  emitChange(startDate, endDate, next, localReturnTime);
                }}
                className="border-edge-strong bg-surface text-ink focus:border-brand h-10 w-full rounded-xl border px-3 text-sm font-semibold tabular-nums outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="wizard-return-time"
                className="text-ink-muted flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase"
              >
                <Clock className="text-brand h-3.5 w-3.5" />
                Return Time ({endDate})
              </label>
              <input
                id="wizard-return-time"
                type="time"
                value={localReturnTime}
                onChange={(e) => {
                  const next = e.target.value;
                  setLocalReturnTime(next);
                  setActivePreset('custom');
                  emitChange(startDate, endDate, localPickupTime, next);
                }}
                className="border-edge-strong bg-surface text-ink focus:border-brand h-10 w-full rounded-xl border px-3 text-sm font-semibold tabular-nums outline-none"
              />
            </div>
          </div>

          {validationError && (
            <div
              role="alert"
              className="border-danger-border bg-danger-tint text-danger flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Month Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                  const sStr = formatDate(yday);
                  const eStr = formatDate(new Date());
                  setLocalPickupTime('10:00');
                  setLocalReturnTime('10:00');
                  emitChange(sStr, eStr, '10:00', '10:00');
                  setIsSelectingEndDate(false);
                }}
                className="border-edge-strong text-ink-secondary bg-surface hover:bg-surface-muted shrink-0 cursor-pointer rounded-full border px-3 py-2 text-xs font-bold transition-colors"
              >
                Yesterday
              </button>
              <button
                type="button"
                onClick={() => {
                  const def = getDefaultPickupReturn(new Date(), tz);
                  const startObj = parseLocalDate(def.pickupDate);
                  onMonthChange(new Date(startObj.getFullYear(), startObj.getMonth(), 1));
                  const sStr = formatDate(startObj);
                  const eStr = formatDate(parseLocalDate(def.returnDate));
                  setLocalPickupTime(def.pickupTime);
                  setLocalReturnTime(def.returnTime);
                  setActivePreset('1d');
                  emitChange(sStr, eStr, def.pickupTime, def.returnTime);
                  setIsSelectingEndDate(false);
                }}
                className="border-edge-strong text-ink bg-surface hover:bg-surface-muted shrink-0 cursor-pointer rounded-full border px-3.5 py-2 text-xs font-bold transition-colors"
              >
                Next Slot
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
                    setActivePreset('custom');
                    if (!isSelectingEndDate || cellDate < startD) {
                      emitChange(dateStr, dateStr, localPickupTime, localReturnTime);
                      setIsSelectingEndDate(true);
                    } else {
                      emitChange(startDate, dateStr, localPickupTime, localReturnTime);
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
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <div className="flex items-center gap-1.5">
              <CalendarIcon className="text-brand h-3.5 w-3.5 shrink-0" />
              <span className="text-ink-subtle tabular-nums">
                <strong className="text-ink">
                  {parsedPickup.iso && parsedReturn.iso
                    ? formatShopRange(parsedPickup.iso, parsedReturn.iso, tz)
                    : `${startDate} → ${endDate}`}
                </strong>
              </span>
            </div>
            {duration && (
              <span className="bg-brand-tint text-brand border-brand/20 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                {duration.label}
              </span>
            )}
          </div>

          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={Boolean(validationError)}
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

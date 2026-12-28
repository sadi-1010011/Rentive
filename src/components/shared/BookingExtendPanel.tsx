import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarPlus, Loader2 } from 'lucide-react';
import { bookingsApi } from '@/api';
import { Button } from '@/components/ui';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { toast } from '@/hooks/useToast';
import {
  formatShopRange,
  getShopDateKey,
  getShopTimeInput,
  getTimezoneLabel,
  resolveShopTimezone,
  safeParseShopLocalToUtcIso,
} from '@/lib/domain';
import { formatCurrency } from '@/lib/utils';
import { getErrorMessage, type QuoteBookingResponse } from '@/types/api';

interface BookingExtendPanelProps {
  bookingId: string;
  currentStartDateIso?: string;
  currentEndDateIso?: string;
  currentEndDateLabel: string;
  bookingTimezone?: string | null;
  currencySymbol: string;
  onExtended?: () => void;
}

function getDefaultExtendedDateTime(iso?: string, tz?: string | null): { date: string; time: string } {
  const base = iso ? new Date(iso) : new Date();
  const validBase = isNaN(base.getTime()) ? new Date() : base;
  const next = new Date(validBase.getTime() + 24 * 60 * 60 * 1000);
  const resolvedTz = resolveShopTimezone(tz).timezone;
  return {
    date: getShopDateKey(next, resolvedTz),
    time: getShopTimeInput(next, resolvedTz),
  };
}

export function BookingExtendPanel({
  bookingId,
  currentStartDateIso,
  currentEndDateIso,
  currentEndDateLabel,
  bookingTimezone,
  currencySymbol,
  onExtended,
}: BookingExtendPanelProps) {
  const queryClient = useQueryClient();
  const tz = resolveShopTimezone(bookingTimezone).timezone;
  const tzLabel = getTimezoneLabel(tz);

  const [open, setOpen] = useState(false);
  const [newDate, setNewDate] = useState(() => getDefaultExtendedDateTime(currentEndDateIso, tz).date);
  const [newTime, setNewTime] = useState(() => getDefaultExtendedDateTime(currentEndDateIso, tz).time);
  const [quote, setQuote] = useState<QuoteBookingResponse | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);

  const parsedTarget = useMemo(
    () => safeParseShopLocalToUtcIso(newDate, newTime, tz),
    [newDate, newTime, tz],
  );

  const localError = useMemo(() => {
    if (!open) return null;
    if (parsedTarget.error) return parsedTarget.error;
    if (parsedTarget.iso && currentEndDateIso) {
      if (new Date(parsedTarget.iso).getTime() <= new Date(currentEndDateIso).getTime()) {
        return 'New return date & time must be strictly after the current return date & time.';
      }
    }
    return null;
  }, [open, parsedTarget, currentEndDateIso]);

  useEffect(() => {
    if (!open || !parsedTarget.iso || localError) {
      setQuote(null);
      setQuoteError(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsQuoting(true);
      setQuoteError(null);
      try {
        const res = await bookingsApi.quote(bookingId, {
          new_pickup_at: currentStartDateIso || undefined,
          new_return_at: parsedTarget.iso!,
        });
        if (!cancelled) setQuote(res);
      } catch (err) {
        if (!cancelled) {
          setQuote(null);
          setQuoteError(getErrorMessage(err, 'Unable to preview extension quote.'));
        }
      } finally {
        if (!cancelled) setIsQuoting(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, bookingId, currentStartDateIso, parsedTarget.iso, localError]);

  const extendMutation = useMutation({
    mutationFn: () => {
      if (!parsedTarget.iso) {
        throw new Error(parsedTarget.error || 'Choose a valid return date and time.');
      }
      return bookingsApi.extend(bookingId, parsedTarget.iso);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookingPayments(bookingId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({
        queryKey: queryKeys.analyticsAll,
        refetchType: 'all',
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.dashboardMetrics,
        refetchType: 'all',
      });
      const label = res.durationLabel || `${res.addedDays} day${res.addedDays === 1 ? '' : 's'}`;
      toast.success(
        `Extended (${label}${res.deltaAmount !== 0 ? `, ${res.deltaAmount >= 0 ? '+' : ''}${formatCurrency(res.deltaAmount, currencySymbol)}` : ''})`,
      );
      setOpen(false);
      onExtended?.();
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Unable to extend booking for those date-times.'));
    },
  });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          const def = getDefaultExtendedDateTime(currentEndDateIso, tz);
          setNewDate(def.date);
          setNewTime(def.time);
          setQuote(null);
          setQuoteError(null);
          setOpen(true);
        }}
        className="text-brand border-brand/30 bg-brand-tint/60 hover:bg-brand-tint inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors"
      >
        <CalendarPlus className="h-3.5 w-3.5" />
        Extend Return Time
      </button>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedTarget.iso || localError) {
      toast.error(localError || 'Choose a valid new return date & time.');
      return;
    }
    if (quote?.hasConflict) {
      toast.error(quote.conflictMessage || 'Selected time conflicts with another booking.');
      return;
    }
    extendMutation.mutate();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-brand-tint/50 border-brand/25 space-y-3 rounded-xl border p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-brand text-[10px] font-bold tracking-wider uppercase">
          New Return Date &amp; Time ({tzLabel}, after {currentEndDateLabel})
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="date"
          required
          aria-label="New return date"
          value={newDate}
          onChange={(e) => setNewDate(e.target.value)}
          className="border-edge-strong bg-surface text-ink h-9 w-full rounded-lg border px-2.5 text-xs tabular-nums outline-none"
        />
        <input
          type="time"
          required
          aria-label="New return time"
          value={newTime}
          onChange={(e) => setNewTime(e.target.value)}
          className="border-edge-strong bg-surface text-ink h-9 w-full rounded-lg border px-2.5 text-xs tabular-nums outline-none"
        />
      </div>

      {localError && (
        <p role="alert" className="text-danger text-xs font-semibold">
          {localError}
        </p>
      )}

      {!localError && isQuoting && (
        <div className="text-ink-muted flex items-center gap-1.5 text-xs">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Checking availability &amp; pricing delta...
        </div>
      )}

      {!localError && quoteError && (
        <p role="alert" className="text-danger text-xs font-semibold">
          {quoteError}
        </p>
      )}

      {!localError && quote && (
        <div
          className={`space-y-1.5 rounded-lg border p-2.5 text-xs ${
            quote.hasConflict
              ? 'border-danger-border bg-danger-tint text-danger'
              : 'border-edge bg-surface text-ink'
          }`}
        >
          {quote.hasConflict && (
            <div className="flex items-start gap-1.5 font-semibold">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{quote.conflictMessage}</span>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span className="text-ink-secondary font-medium">{quote.durationLabel}</span>
            <span className="font-bold">
              {quote.deltaAmount >= 0 ? '+' : ''}
              {formatCurrency(quote.deltaAmount, currencySymbol)} delta
            </span>
          </div>
          <div className="text-ink-muted flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
            <span>
              {currentStartDateIso
                ? formatShopRange(currentStartDateIso, quote.returnAt, tz)
                : quote.formattedRange}
            </span>
            <span>
              {formatCurrency(quote.previousTotal, currencySymbol)} &rarr;{' '}
              <strong className="text-ink">{formatCurrency(quote.newTotal, currencySymbol)}</strong>
              {quote.taxDelta !== 0 && (
                <> (tax {quote.taxDelta >= 0 ? '+' : ''}{formatCurrency(quote.taxDelta, currencySymbol)})</>
              )}
            </span>
          </div>
        </div>
      )}

      <div className="flex justify-end gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 min-h-0 px-3 text-xs"
          onClick={() => setOpen(false)}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={Boolean(localError) || Boolean(quote?.hasConflict) || isQuoting}
          loading={extendMutation.isPending}
          className="h-9 min-h-0 px-3 text-xs"
        >
          Confirm Extension
        </Button>
      </div>
    </form>
  );
}

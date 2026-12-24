import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus } from 'lucide-react';
import { bookingsApi } from '@/api';
import { Button } from '@/components/ui';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { toast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/utils';
import { getErrorMessage } from '@/types/api';

interface BookingExtendPanelProps {
  bookingId: string;
  currentEndDateIso?: string;
  currentEndDateLabel: string;
  currencySymbol: string;
  onExtended?: () => void;
}

function getNextDayInputValue(iso?: string): string {
  const base = iso ? new Date(iso) : new Date();
  if (isNaN(base.getTime())) return '';
  base.setDate(base.getDate() + 1);
  return base.toISOString().slice(0, 10);
}

export function BookingExtendPanel({
  bookingId,
  currentEndDateIso,
  currentEndDateLabel,
  currencySymbol,
  onExtended,
}: BookingExtendPanelProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [newEndDate, setNewEndDate] = useState(() => getNextDayInputValue(currentEndDateIso));

  const extendMutation = useMutation({
    mutationFn: () => bookingsApi.extend(bookingId, newEndDate),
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
      toast.success(
        `Extended by ${res.addedDays} day${res.addedDays === 1 ? '' : 's'} (+${formatCurrency(res.deltaAmount, currencySymbol)})`,
      );
      setOpen(false);
      onExtended?.();
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Unable to extend booking for those dates.'));
    },
  });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setNewEndDate(getNextDayInputValue(currentEndDateIso));
          setOpen(true);
        }}
        className="text-brand border-brand/30 bg-brand-tint/60 hover:bg-brand-tint inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors"
      >
        <CalendarPlus className="h-3.5 w-3.5" />
        Extend Return Date
      </button>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEndDate) {
      toast.error('Choose a new return date.');
      return;
    }
    extendMutation.mutate();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-brand-tint/50 border-brand/25 flex flex-wrap items-end gap-2 rounded-xl border p-3"
    >
      <div className="min-w-[160px] flex-1">
        <label className="text-brand mb-1 block text-[10px] font-bold tracking-wider uppercase">
          New Return Date (after {currentEndDateLabel})
        </label>
        <input
          type="date"
          required
          min={getNextDayInputValue(currentEndDateIso)}
          value={newEndDate}
          onChange={(e) => setNewEndDate(e.target.value)}
          className="border-edge-strong bg-surface text-ink h-9 w-full rounded-lg border px-2.5 text-xs outline-none"
        />
      </div>
      <div className="flex gap-1.5">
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
          loading={extendMutation.isPending}
          className="h-9 min-h-0 px-3 text-xs"
        >
          Confirm Extension
        </Button>
      </div>
    </form>
  );
}

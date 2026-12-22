import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  ExternalLink,
  FileText,
  Plus,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { HandoverConfirmDialog, ReturnBookingModal } from '@/components/shared';
import { EmptyState, PageHeader, StatusBadge } from '@/components/ui';
import { getAssetDetailsRoute, ROUTES } from '@/constants';
import {
  useBookingsQuery,
  useReturnBookingMutation,
  useUpdateBookingMutation,
} from '@/hooks/queries';
import { toast } from '@/hooks/useToast';
import { buildCalendarAgendaItems, type AgendaItem } from '@/lib/domain';
import { getCurrencySymbol, parseLocalDate, toLocalDateKey } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { Booking } from '@/types';
import type { ReturnBookingPayload } from '@/types/api';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export default function CalendarView() {
  const navigate = useNavigate();
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);
  const { data: bookings = [] } = useBookingsQuery();
  const updateBookingMutation = useUpdateBookingMutation();
  const returnBookingMutation = useReturnBookingMutation();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateKey());
  const [earlyHandoverBooking, setEarlyHandoverBooking] = useState<Booking | null>(null);
  const [returningBooking, setReturningBooking] = useState<Booking | null>(null);

  const agendaItems = useMemo(() => buildCalendarAgendaItems(bookings), [bookings]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, AgendaItem[]>();
    for (const item of agendaItems) {
      const list = map.get(item.date) || [];
      list.push(item);
      map.set(item.date, list);
    }
    return map;
  }, [agendaItems]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();

  const days = useMemo(() => {
    const result: Array<string | null> = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      result.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      const m = String(month + 1).padStart(2, '0');
      const d = String(i).padStart(2, '0');
      result.push(`${year}-${m}-${d}`);
    }
    return result;
  }, [year, month, daysInMonth, firstDayOfMonth]);

  const ongoingRentalDates = useMemo(() => {
    const activeSet = new Set<string>();
    const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    const monthStart = `${monthPrefix}-01`;
    const monthEnd = `${monthPrefix}-${String(daysInMonth).padStart(2, '0')}`;

    for (const b of bookings) {
      if (['Completed', 'Cancelled', 'Draft'].includes(b.status)) continue;
      const sKey = b.rawStartDate ? toLocalDateKey(b.rawStartDate) : '';
      const eKey = b.rawEndDate ? toLocalDateKey(b.rawEndDate) : '';
      if (!sKey || !eKey || eKey < monthStart || sKey > monthEnd) continue;

      const clampedStart = sKey < monthStart ? monthStart : sKey;
      const clampedEnd = eKey > monthEnd ? monthEnd : eKey;
      const cursor = parseLocalDate(clampedStart);
      const endDate = parseLocalDate(clampedEnd);

      while (cursor <= endDate) {
        activeSet.add(toLocalDateKey(cursor));
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    return activeSet;
  }, [bookings, year, month, daysInMonth]);

  const todayKey = toLocalDateKey();
  const selectedItems = itemsByDate.get(selectedDate) || [];

  const handleAgendaAction = (item: AgendaItem) => {
    if (item.isDisabled) return;
    const matched = bookings.find((b) => b.id === item.bookingId);
    if (item.actionType === 'start') {
      if (item.isEarlyHandover && matched) {
        setEarlyHandoverBooking(matched);
        return;
      }
      const nextStatus = item.deliveryType === 'Delivery' ? 'Out for Delivery' : 'Active';
      updateBookingMutation.mutate({
        id: item.bookingId,
        updates: { status: nextStatus, actual_handover_at: new Date().toISOString() },
      });
    } else if (item.actionType === 'end' && matched) {
      setReturningBooking(matched);
    }
  };

  const handleConfirmEarlyHandover = (actualHandoverAtIso: string) => {
    if (!earlyHandoverBooking) return;
    const nextStatus =
      earlyHandoverBooking.deliveryType === 'Delivery' ? 'Out for Delivery' : 'Active';
    updateBookingMutation.mutate(
      {
        id: earlyHandoverBooking.id,
        updates: {
          status: nextStatus,
          actual_handover_at: actualHandoverAtIso,
          confirm_early_handover: true,
        },
      },
      {
        onSuccess: () => {
          toast.success(`Early handover recorded — booking marked ${nextStatus}.`);
          setEarlyHandoverBooking(null);
        },
      },
    );
  };

  const handleConfirmReturn = (payload: ReturnBookingPayload) => {
    if (!returningBooking) return;
    returnBookingMutation.mutate(
      { id: returningBooking.id, payload },
      {
        onSuccess: (res) => {
          if (res.lateFeeApplied > 0) {
            toast.success(
              `Marked returned · ${currencySymbol}${res.lateFeeApplied.toLocaleString('en-IN')} late fee added.`,
            );
          } else if (res.lateFeeWaived) {
            toast.success('Marked returned · late fee waived.');
          } else {
            toast.success('Item marked returned and inventory released.');
          }
          setReturningBooking(null);
        },
      },
    );
  };

  return (
    <div className="animate-fadeIn space-y-6">
      <PageHeader
        title="Calendar"
        subtitle="Manage your daily agenda and schedules."
        backTo={ROUTES.DASHBOARD}
      />

      <div className="grid grid-cols-1 gap-6 md:gap-5 lg:grid-cols-3">
        <div className="bg-surface border-edge rounded-2xl border p-6 shadow-sm md:p-5 lg:col-span-2 lg:p-6">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-ink text-lg font-bold">
              {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
                className="border-edge dark:hover:bg-surface-muted cursor-pointer rounded-lg border p-1.5 transition-colors hover:bg-gray-50"
              >
                <ChevronLeft className="text-ink-secondary h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
                className="border-edge dark:hover:bg-surface-muted cursor-pointer rounded-lg border p-1.5 transition-colors hover:bg-gray-50"
              >
                <ChevronRight className="text-ink-secondary h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="text-ink-muted mb-2 grid grid-cols-7 gap-2 text-center text-xs font-semibold">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-2">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {days.map((date, index) => {
              if (!date) return <div key={`empty-${index}`} className="aspect-square" />;

              const dayItems = itemsByDate.get(date) || [];
              const hasOngoingRental = ongoingRentalDates.has(date);
              const isSelected = selectedDate === date;
              const isToday = date === todayKey;

              return (
                <motion.button
                  key={date}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setSelectedDate(date)}
                  className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border text-sm font-bold transition-colors ${
                    isSelected
                      ? 'bg-brand text-brand-contrast border-brand shadow-md'
                      : isToday
                        ? 'bg-brand-tint text-brand border-edge-strong dark:border-brand-accent/40'
                        : hasOngoingRental
                          ? 'bg-brand-tint/40 text-ink border-brand/30 hover:border-brand'
                          : 'bg-surface dark:bg-surface-muted text-ink border-edge hover:border-edge-strong'
                  }`}
                >
                  <span>{parseInt(date.split('-')[2], 10)}</span>
                  {dayItems.length > 0 && (
                    <div className="absolute bottom-1.5 flex gap-0.5">
                      {dayItems.slice(0, 3).map((item) => (
                        <div
                          key={item.id}
                          className={`h-1 w-1 rounded-full ${isSelected ? 'bg-brand-contrast' : 'bg-brand-accent'}`}
                        />
                      ))}
                    </div>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>

        <div className="bg-surface border-edge h-fit rounded-2xl border p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-ink flex items-center gap-2 text-sm font-bold">
              <CalendarIcon className="text-brand h-4 w-4" />
              Agenda for{' '}
              {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('default', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </h3>
            <button
              type="button"
              onClick={() =>
                navigate(`${ROUTES.BOOKINGS}?openWizard=true&startDate=${selectedDate}`)
              }
              className="bg-brand hover:bg-brand-hover text-brand-contrast flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg shadow-xs transition-colors"
              title="New booking on this date"
              aria-label="New booking on selected date"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-150 space-y-3 overflow-y-auto pr-1">
            {selectedItems.length === 0 ? (
              <EmptyState
                icon={CalendarIcon}
                title="No agenda items"
                description="No scheduled handovers or returns for this day."
                className="border-edge bg-surface-field rounded-xl border border-dashed py-8"
              />
            ) : (
              selectedItems.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border p-4 ${
                    item.isCompleted
                      ? 'dark:bg-surface-muted/60 border-transparent bg-gray-50 opacity-70'
                      : 'bg-surface dark:bg-surface-muted border-edge hover:border-edge-strong'
                  } transition-all`}
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <span className="text-brand text-[10px] font-bold tracking-wide uppercase">
                      {item.time} • {item.type}
                    </span>
                    <StatusBadge
                      status={item.isCompleted ? item.badgeLabel : item.status}
                      type="booking"
                    />
                  </div>
                  <h4 className="text-ink mb-1 text-sm font-bold">{item.assetName}</h4>
                  <p className="text-ink-secondary mb-3 text-xs">Renter: {item.renter}</p>

                  <div className="space-y-1.5">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleAgendaAction(item)}
                        disabled={item.isDisabled || updateBookingMutation.isPending}
                        aria-describedby={
                          !item.isCompleted && item.isDisabled && item.disabledReason
                            ? `cal-reason-${item.id}`
                            : undefined
                        }
                        className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-all ${
                          item.isDisabled
                            ? 'bg-surface-subtle text-ink-subtle cursor-not-allowed'
                            : 'dark:bg-brand dark:hover:bg-brand-hover text-brand-contrast cursor-pointer bg-[#111111] hover:bg-[#222222]'
                        }`}
                      >
                        {item.isCompleted ? item.actionCompletedText : item.actionText}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`${ROUTES.BOOKINGS}?bookingId=${item.bookingId}`)}
                        className="border-edge hover:bg-surface-muted dark:hover:bg-surface-subtle text-ink flex cursor-pointer items-center justify-center rounded-lg border px-2 transition-colors"
                        title="View Booking"
                        aria-label="View Booking"
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </button>
                      {item.assetId && (
                        <button
                          type="button"
                          onClick={() => navigate(getAssetDetailsRoute(item.assetId!))}
                          className="border-edge hover:bg-surface-muted dark:hover:bg-surface-subtle text-ink flex cursor-pointer items-center justify-center rounded-lg border px-2 transition-colors"
                          title="View Asset"
                          aria-label="View Asset"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {!item.isCompleted && item.isDisabled && item.disabledReason && (
                      <p
                        id={`cal-reason-${item.id}`}
                        className="text-[11px] font-medium text-amber-800 dark:text-amber-300"
                      >
                        {item.disabledReason}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <HandoverConfirmDialog
        booking={earlyHandoverBooking}
        onClose={() => setEarlyHandoverBooking(null)}
        onConfirm={handleConfirmEarlyHandover}
        isPending={updateBookingMutation.isPending}
      />

      <ReturnBookingModal
        booking={returningBooking}
        currencySymbol={currencySymbol}
        onClose={() => setReturningBooking(null)}
        onConfirm={handleConfirmReturn}
        isPending={returnBookingMutation.isPending}
      />
    </div>
  );
}

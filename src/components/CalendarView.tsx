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
import {
  HandoverConfirmDialog,
  QueryErrorState,
  ReturnBookingModal,
  ServerWakeBanner,
} from '@/components/shared';
import { EmptyState, PageHeader, SkeletonCard, SkeletonMetric, StatusBadge } from '@/components/ui';
import { getAssetDetailsRoute, ROUTES } from '@/constants';
import {
  useBookingsQuery,
  useReturnBookingMutation,
  useUpdateBookingMutation,
} from '@/hooks/queries';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import { toast } from '@/hooks/useToast';
import {
  buildCalendarAgendaItems,
  getShopDateKey,
  getTimezoneLabel,
  resolveShopTimezone,
  type AgendaItem,
} from '@/lib/domain';
import { formatDate, getCurrencySymbol, parseLocalDate, toLocalDateKey } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { Booking } from '@/types';
import type { ReturnBookingPayload } from '@/types/api';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export default function CalendarView() {
  const navigate = useNavigate();
  const { user } = useAppStore();
  const currencySymbol = getCurrencySymbol(user?.currency);
  const bookingsQuery = useBookingsQuery();
  const { data: bookings = [] } = bookingsQuery;
  const isSlow = useSlowLoading(bookingsQuery.isLoading, {
    isRetrying: bookingsQuery.failureCount > 0,
  });
  const updateBookingMutation = useUpdateBookingMutation();
  const returnBookingMutation = useReturnBookingMutation();

  const shopTz = resolveShopTimezone(user?.timezone).timezone;
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(() => getShopDateKey(new Date(), shopTz));
  const [earlyHandoverBooking, setEarlyHandoverBooking] = useState<Booking | null>(null);
  const [returningBooking, setReturningBooking] = useState<Booking | null>(null);

  const agendaItems = useMemo(
    () => buildCalendarAgendaItems(bookings, undefined, user?.timezone),
    [bookings, user?.timezone],
  );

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
      const bTz = resolveShopTimezone(b.bookingTimezone || shopTz).timezone;
      const sIso = b.pickupAt || b.rawStartDate;
      const eIso = b.returnAt || b.rawEndDate;
      const sKey = sIso ? getShopDateKey(sIso, bTz) : '';
      const eKey = eIso ? getShopDateKey(eIso, bTz) : '';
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
  }, [bookings, year, month, daysInMonth, shopTz]);

  const todayKey = getShopDateKey(new Date(), shopTz);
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
          const quarantinedCount = res.quarantinedAssetIds?.length ?? 0;
          const quarantineNote =
            quarantinedCount > 0
              ? ` · ${quarantinedCount} asset${quarantinedCount > 1 ? 's' : ''} quarantined`
              : '';
          if (res.lateFeeApplied > 0) {
            toast.success(
              `Marked returned · ${currencySymbol}${res.lateFeeApplied.toLocaleString('en-IN')} late fee added${quarantineNote}.`,
            );
          } else if (res.lateFeeWaived) {
            toast.success(`Marked returned · late fee waived${quarantineNote}.`);
          } else {
            toast.success(
              quarantinedCount > 0
                ? `Marked returned${quarantineNote}. Clear quarantine after inspection.`
                : 'Item marked returned and inventory released.',
            );
          }
          setReturningBooking(null);
        },
      },
    );
  };

  if (bookingsQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Calendar"
          subtitle="Manage your daily agenda and schedules."
          backTo={ROUTES.DASHBOARD}
        />
        {isSlow && <ServerWakeBanner retryCount={bookingsQuery.failureCount} />}
        <div className="grid grid-cols-1 gap-6 md:gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <SkeletonCard className="h-80" />
          </div>
          <SkeletonMetric />
        </div>
      </div>
    );
  }

  if (bookingsQuery.isError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Calendar"
          subtitle="Manage your daily agenda and schedules."
          backTo={ROUTES.DASHBOARD}
        />
        <QueryErrorState
          title="Could not load calendar"
          description="We ran into a problem fetching your schedule. Please try again."
          isRetrying={bookingsQuery.isFetching}
          onRetry={() => void bookingsQuery.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="animate-fadeIn space-y-6">
      <PageHeader
        title="Calendar"
        subtitle="Manage your daily agenda and schedules."
        backTo={ROUTES.DASHBOARD}
      />

      <div className="grid grid-cols-1 gap-6 md:gap-5 lg:grid-cols-3">
        <div className="bg-surface border-edge rounded-2xl border p-4 shadow-sm md:p-5 lg:col-span-2 lg:p-6">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-ink text-lg font-bold">
              {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
                className="border-edge hover:bg-surface-muted cursor-pointer rounded-lg border p-1.5 transition-colors"
              >
                <ChevronLeft className="text-ink-secondary h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
                className="border-edge hover:bg-surface-muted cursor-pointer rounded-lg border p-1.5 transition-colors"
              >
                <ChevronRight className="text-ink-secondary h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="text-ink-muted mb-2 grid grid-cols-7 gap-1 text-center text-xs font-semibold sm:gap-2">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-2">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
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
                  className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border text-xs font-bold transition-colors sm:text-sm ${
                    isSelected
                      ? 'bg-brand text-brand-contrast border-brand shadow-md'
                      : isToday
                        ? 'bg-brand-tint text-brand-text border-brand/30'
                        : hasOngoingRental
                          ? 'bg-brand-tint/40 text-ink border-brand/30 hover:border-brand'
                          : 'bg-surface dark:bg-surface-muted text-ink border-edge hover:border-edge-strong'
                  }`}
                >
                  <span>{parseInt(date.split('-')[2], 10)}</span>
                  {dayItems.length > 0 && (
                    <div className="absolute bottom-1 flex gap-0.5">
                      {dayItems.slice(0, 3).map((item) => (
                        <div
                          key={item.id}
                          className={`h-1 w-1 rounded-full ${isSelected ? 'bg-brand-contrast' : 'bg-brand'}`}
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
              <CalendarIcon className="text-brand h-4 w-4 shrink-0" />
              Agenda for {formatDate(selectedDate)}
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
                      ? 'bg-surface-muted/60 border-transparent opacity-70'
                      : 'bg-surface dark:bg-surface-muted border-edge hover:border-edge-strong'
                  } transition-all`}
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <span className="text-brand text-[10px] font-bold tracking-wide uppercase tabular-nums">
                      {item.time}{' '}
                      {item.timezoneLabel ||
                        getTimezoneLabel(item.timezone || shopTz)}
                      {' • '}
                      {item.type}
                    </span>
                    <StatusBadge
                      status={item.isCompleted ? item.badgeLabel : item.status}
                      type="booking"
                    />
                  </div>
                  <h4 className="text-ink mb-1 text-sm font-bold break-words">{item.assetName}</h4>
                  <p className="text-ink-secondary mb-3 text-xs break-words">Renter: {item.renter}</p>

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
                        className={`min-h-10 flex-1 rounded-lg py-2 text-xs font-bold transition-all ${
                          item.isDisabled
                            ? 'bg-surface-subtle text-ink-subtle cursor-not-allowed'
                            : 'bg-brand hover:bg-brand-hover active:bg-brand-active text-brand-contrast cursor-pointer'
                        }`}
                      >
                        {item.isCompleted ? item.actionCompletedText : item.actionText}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`${ROUTES.BOOKINGS}?bookingId=${item.bookingId}`)}
                        className="border-edge hover:bg-surface-muted dark:hover:bg-surface-subtle text-ink flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors"
                        title="View Booking"
                        aria-label="View Booking"
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </button>
                      {item.assetId && (
                        <button
                          type="button"
                          onClick={() => navigate(getAssetDetailsRoute(item.assetId!))}
                          className="border-edge hover:bg-surface-muted dark:hover:bg-surface-subtle text-ink flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors"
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
                        className="text-warning text-[11px] font-medium"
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

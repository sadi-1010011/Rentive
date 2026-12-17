import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  ExternalLink,
  FileText,
  Plus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { PageHeader } from '@/components/ui';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { ApiBooking, UpdateBookingPayload } from '@/types/api';
import { getErrorMessage } from '@/types/api';
import { toast } from '@/hooks/useToast';
import { toLocalDateKey } from '@/lib/utils';

interface CalendarBooking {
  id: string;
  customerName: string;
  assetName: string;
  assetId: string;
  rawStartDate: string;
  rawEndDate: string;
  status: string;
  deliveryType: 'Delivery' | 'Pickup';
}

interface CalendarAgendaItem {
  id: string;
  bookingId: string;
  actionType: 'start' | 'end';
  date: string;
  time: string;
  type: string;
  assetName: string;
  assetId: string;
  renter: string;
  status: string;
  statusColor: string;
  actionText: string;
  actionCompletedText: string;
  isCompleted: boolean;
  isDisabled: boolean;
  badgeLabel: string;
  deliveryType: 'Delivery' | 'Pickup';
}

export default function CalendarView() {
  const navigate = useNavigate();

  const queryClient = useQueryClient();
  const { data: bookings = [] } = useQuery<ApiBooking[], Error, CalendarBooking[]>({
    queryKey: ['bookings'],
    queryFn: async () => {
      const { data } = await api.get<ApiBooking[]>('/bookings');
      return data || [];
    },
    select: (data) =>
      data.map((b: ApiBooking) => ({
        id: b.id,
        customerName: b.customers?.name || 'Unknown',
        assetName: b.booking_assets?.[0]?.assets?.name || 'Multiple Items',
        assetId: b.booking_assets?.[0]?.assets?.id || '',
        rawStartDate: b.start_date,
        rawEndDate: b.end_date,
        status: b.status,
        deliveryType: b.delivery_type || 'Pickup',
      })),
  });

  const updateBookingMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: UpdateBookingPayload }) => {
      return api.put(`/bookings/${id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update booking status.'));
    },
  });

  // Dynamically generate all agenda items
  const agendaItems = React.useMemo(() => {
    const items: CalendarAgendaItem[] = [];
    const todayKey = toLocalDateKey();

    bookings.forEach((b) => {
      const startStr = b.rawStartDate ? toLocalDateKey(b.rawStartDate) : '';
      const endStr = b.rawEndDate ? toLocalDateKey(b.rawEndDate) : '';

      if (startStr) {
        const isHandedOver = ['Active', 'Out for Delivery', 'Completed', 'Cancelled'].includes(
          b.status,
        );
        const isFutureStart = startStr > todayKey;
        const badgeLabel =
          b.status === 'Completed'
            ? 'Completed'
            : b.status === 'Cancelled'
              ? 'Cancelled'
              : isHandedOver
                ? 'Handed Over'
                : b.status;

        items.push({
          id: `start-${b.id}`,
          bookingId: b.id,
          actionType: 'start',
          deliveryType: b.deliveryType,
          time: '10:00 AM',
          date: startStr,
          type: 'HANDOVER',
          assetId: b.assetId,
          assetName: b.assetName,
          renter: b.customerName,
          status: b.status,
          statusColor: 'bg-blue-100 text-blue-800',
          actionText: isFutureStart ? 'Scheduled' : 'Complete Handover',
          actionCompletedText:
            b.status === 'Completed' ? 'Handover Completed' : 'Handed Over',
          isCompleted: isHandedOver,
          isDisabled: isHandedOver || isFutureStart,
          badgeLabel,
        });
      }

      if (endStr) {
        const isReturned = ['Completed', 'Cancelled'].includes(b.status);
        const canReturn = ['Active', 'Out for Delivery'].includes(b.status);
        items.push({
          id: `end-${b.id}`,
          bookingId: b.id,
          actionType: 'end',
          deliveryType: b.deliveryType,
          time: '04:00 PM',
          date: endStr,
          type: 'RETURN',
          assetId: b.assetId,
          assetName: b.assetName,
          renter: b.customerName,
          status: b.status,
          statusColor: 'bg-purple-100 text-purple-800',
          actionText: canReturn ? 'Complete Return' : 'Awaiting Handover',
          actionCompletedText: b.status === 'Cancelled' ? 'Cancelled' : 'Return Completed',
          isCompleted: isReturned,
          isDisabled: isReturned || !canReturn,
          badgeLabel: isReturned ? b.status : b.status,
        });
      }
    });
    return items;
  }, [bookings]);

  const handleAgendaAction = (item: CalendarAgendaItem) => {
    if (item.isDisabled) return;
    if (item.actionType === 'start') {
      const nextStatus = item.deliveryType === 'Delivery' ? 'Out for Delivery' : 'Active';
      updateBookingMutation.mutate({ id: item.bookingId, updates: { status: nextStatus } });
    } else if (item.actionType === 'end') {
      updateBookingMutation.mutate({ id: item.bookingId, updates: { status: 'Completed' } });
    }
  };

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateKey());

  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const days = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    days.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    // Format YYYY-MM-DD
    const y = currentDate.getFullYear();
    const m = String(currentDate.getMonth() + 1).padStart(2, '0');
    const d = String(i).padStart(2, '0');
    days.push(`${y}-${m}-${d}`);
  }

  const selectedItems = agendaItems.filter((item) => item.date === selectedDate);

  return (
    <div className="animate-fadeIn space-y-6">
      <PageHeader title="Calendar" subtitle="Manage your daily agenda and schedules." backTo="/" />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="bg-surface border-edge rounded-2xl border p-6 shadow-sm md:col-span-2">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-ink text-lg font-bold">
              {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex gap-2">
              <button
                onClick={prevMonth}
                className="border-edge dark:hover:bg-surface-muted cursor-pointer rounded-lg border p-1.5 transition-colors hover:bg-gray-50"
              >
                <ChevronLeft className="text-ink-secondary h-5 w-5" />
              </button>
              <button
                onClick={nextMonth}
                className="border-edge dark:hover:bg-surface-muted cursor-pointer rounded-lg border p-1.5 transition-colors hover:bg-gray-50"
              >
                <ChevronRight className="text-ink-secondary h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="text-ink-muted mb-2 grid grid-cols-7 gap-2 text-center text-xs font-semibold">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="py-2">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {days.map((date, index) => {
              if (!date) return <div key={index} className="aspect-square"></div>;

              const dayItems = agendaItems.filter((item) => item.date === date);
              const hasOngoingRental = bookings.some((b) => {
                if (['Completed', 'Cancelled', 'Draft'].includes(b.status)) return false;
                const sKey = b.rawStartDate ? toLocalDateKey(b.rawStartDate) : '';
                const eKey = b.rawEndDate ? toLocalDateKey(b.rawEndDate) : '';
                return Boolean(sKey && eKey && sKey <= date && eKey >= date);
              });
              const isSelected = selectedDate === date;
              const isToday = date === toLocalDateKey();

              return (
                <motion.button
                  key={date}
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
                      {dayItems.slice(0, 3).map((_, i) => (
                        <div
                          key={i}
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
              onClick={() => navigate(`/bookings?openWizard=true&startDate=${selectedDate}`)}
              className="bg-brand hover:bg-brand-hover text-brand-contrast flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg shadow-xs transition-colors"
              title="New booking on this date"
              aria-label="New booking on selected date"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-150 space-y-3 overflow-y-auto pr-1">
            {selectedItems.length === 0 ? (
              <p className="dark:text-ink-muted dark:bg-surface-muted border-edge rounded-xl border border-dashed bg-gray-50 p-4 text-center text-sm text-gray-500 italic">
                No agenda items for this day.
              </p>
            ) : (
              selectedItems.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border p-4 ${item.isCompleted ? 'dark:bg-surface-muted/60 border-transparent bg-gray-50 opacity-70' : 'bg-surface dark:bg-surface-muted border-edge hover:border-edge-strong'} transition-all`}
                >
                  <div className="mb-2 flex items-start justify-between">
                    <span className="text-brand text-[10px] font-bold tracking-wide uppercase">
                      {item.time} • {item.type}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${item.isCompleted ? 'bg-gray-100 text-gray-500 dark:bg-stone-800 dark:text-stone-400' : item.statusColor}`}
                    >
                      {item.badgeLabel}
                    </span>
                  </div>
                  <h4 className="text-ink mb-1 text-sm font-bold">{item.assetName}</h4>
                  <p className="text-ink-secondary mb-3 text-xs">Renter: {item.renter}</p>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAgendaAction(item)}
                      disabled={item.isDisabled || updateBookingMutation.isPending}
                      className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-all ${
                        item.isDisabled
                          ? 'bg-surface-subtle text-ink-subtle cursor-default'
                          : 'dark:bg-brand dark:hover:bg-brand-hover text-brand-contrast cursor-pointer bg-[#111111] hover:bg-[#222222]'
                      }`}
                    >
                      {item.isCompleted ? item.actionCompletedText : item.actionText}
                    </button>
                    <button
                      onClick={() => navigate(`/bookings?bookingId=${item.bookingId}`)}
                      className="border-edge hover:bg-surface-muted dark:hover:bg-surface-subtle text-ink flex cursor-pointer items-center justify-center rounded-lg border px-2 transition-colors"
                      title="View Booking"
                      aria-label="View Booking"
                    >
                      <FileText className="h-3.5 w-3.5" />
                    </button>
                    {item.assetId && (
                      <button
                        onClick={() => navigate(`/inventory/asset/${item.assetId}`)}
                        className="border-edge hover:bg-surface-muted dark:hover:bg-surface-subtle text-ink flex cursor-pointer items-center justify-center rounded-lg border px-2 transition-colors"
                        title="View Asset"
                        aria-label="View Asset"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

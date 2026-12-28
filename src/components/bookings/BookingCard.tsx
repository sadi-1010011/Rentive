import React from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, CalendarDays, MessageCircle, Phone, Store, Truck } from 'lucide-react';
import { getBookingLedger } from '@/api/mappers';
import { Button, StatusBadge } from '@/components/ui';
import {
  calculateBillableDuration,
  formatShopRange,
  getBookingAssetIssue,
  isBookingOverdueReturn,
  type BookingsTab,
} from '@/lib/domain';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { getInitials, isBookingFuture } from '@/lib/utils';
import type { Booking } from '@/types';

interface BookingCardProps {
  booking: Booking;
  activeTab: BookingsTab;
  currencySymbol: string;
  isUpdating: boolean;
  onSelect: (booking: Booking) => void;
  onEditDraft: (e: React.MouseEvent, booking: Booking) => void;
  onConfirmDraft: (e: React.MouseEvent, booking: Booking) => void;
  onHandover: (e: React.MouseEvent, booking: Booking) => void;
  onMarkReturned: (e: React.MouseEvent, booking: Booking) => void;
}

export function BookingCard({
  booking,
  activeTab,
  currencySymbol,
  isUpdating,
  onSelect,
  onEditDraft,
  onConfirmDraft,
  onHandover,
  onMarkReturned,
}: BookingCardProps) {
  const pickupIso = booking.pickupAt || booking.rawStartDate || booking.startDate;
  const returnIso = booking.returnAt || booking.rawEndDate || booking.endDate;
  const durationDays =
    booking.pricingDaysSnapshot && booking.pricingDaysSnapshot >= 1
      ? booking.pricingDaysSnapshot
      : calculateBillableDuration(pickupIso, returnIso).billableDays;
  const rangeLabel = formatShopRange(pickupIso, returnIso, booking.bookingTimezone);
  const ledger = getBookingLedger(booking);
  const balanceDue = ledger.amountDue;
  const totalCharged =
    booking.status === 'Draft' || booking.status === 'Cancelled'
      ? booking.total
      : ledger.totalCharged;
  const isOverdueReturn = isBookingOverdueReturn(booking);
  const isEarlyHandover = isBookingFuture(booking.rawStartDate);
  const assetIssue =
    booking.status === 'Completed' || booking.status === 'Cancelled'
      ? null
      : getBookingAssetIssue(booking);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
      className="bg-surface border-edge hover:border-brand/40 group relative flex flex-col overflow-hidden rounded-2xl border shadow-sm transition-[border-color,box-shadow] duration-150 hover:shadow-md"
    >
      <button
        type="button"
        aria-label={`View booking for ${booking.customerName} (${booking.assetName})`}
        onClick={() => onSelect(booking)}
        className="flex flex-1 cursor-pointer flex-col text-left"
      >
        <div className="border-edge bg-surface-alt/70 flex w-full items-center justify-between gap-2 border-b px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {booking.customerAvatar ? (
              <img
                src={booking.customerAvatar}
                alt={booking.customerName}
                className="border-edge h-8 w-8 shrink-0 rounded-full border object-cover shadow-xs"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="bg-brand-tint text-brand border-brand/20 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold uppercase">
                {getInitials(booking.customerName)}
              </div>
            )}
            <div className="flex min-w-0 items-baseline gap-1.5">
              <span
                title={booking.customerName}
                className="text-ink truncate text-sm font-bold"
              >
                {booking.customerName}
              </span>
              <span className="text-ink-muted shrink-0 font-mono text-[10px]">
                #{booking.id.slice(0, 6)}
              </span>
            </div>
          </div>
          <StatusBadge status={isOverdueReturn ? 'Overdue' : booking.status} type="booking" />
        </div>

        <div className="w-full grow space-y-2 px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3
              title={booking.assetName}
              className="text-ink group-hover:text-brand line-clamp-1 min-w-0 text-base leading-snug font-bold transition-colors"
            >
              {booking.assetName}
            </h3>
            <span className="text-ink-muted inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold">
              {booking.deliveryType === 'Delivery' ? (
                <Truck className="text-brand h-3.5 w-3.5" />
              ) : (
                <Store className="text-brand h-3.5 w-3.5" />
              )}
              {booking.deliveryType}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-ink-secondary flex min-w-0 items-center gap-1.5 font-medium">
              <CalendarDays className="text-brand h-3.5 w-3.5 shrink-0" />
              <span className="truncate tabular-nums">
                {rangeLabel} ·{' '}
                <span className="text-ink font-semibold tabular-nums">{durationDays}d</span>
              </span>
            </div>

            {booking.status !== 'Cancelled' && booking.status !== 'Draft' && (
              <span
                className={`text-[11px] font-bold tabular-nums ${
                  balanceDue > 0 ? 'text-warning' : 'text-success'
                }`}
              >
                {balanceDue > 0
                  ? `Due ${currencySymbol}${balanceDue.toLocaleString('en-IN')}`
                  : 'Paid'}
              </span>
            )}
          </div>

          {assetIssue && (
            <div
              role="alert"
              className="border-warning-border bg-warning-tint text-warning flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{assetIssue.message}</span>
            </div>
          )}
        </div>
      </button>

      <div className="border-edge bg-surface-muted/60 space-y-1.5 border-t px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-ink text-sm font-extrabold tabular-nums">
              {currencySymbol}
              {totalCharged.toLocaleString('en-IN')}
            </span>
            {(activeTab === 'Upcoming' || activeTab === 'Active') && booking.customerPhone && (
              <div className="flex shrink-0 items-center gap-1">
                <a
                  href={`tel:${booking.customerPhone.replace(/[^\d+]/g, '')}`}
                  className="border-edge bg-surface text-ink-secondary hover:text-brand hover:border-brand/40 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors sm:h-8 sm:w-8"
                  title={`Call ${booking.customerName}`}
                  aria-label={`Call ${booking.customerName}`}
                >
                  <Phone className="h-3.5 w-3.5" />
                </a>
                <a
                  href={`https://wa.me/${booking.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${booking.customerName}, regarding your ${booking.assetName} booking (${rangeLabel}).`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-success-border bg-success-tint text-success hover:bg-success-tint/80 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors sm:h-8 sm:w-8"
                  title={`WhatsApp ${booking.customerName}`}
                  aria-label={`WhatsApp ${booking.customerName}`}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {booking.status === 'Draft' && (
              <>
                <Button size="sm" variant="secondary" onClick={(e) => onEditDraft(e, booking)}>
                  Edit Draft
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={(e) => onConfirmDraft(e, booking)}
                  disabled={isUpdating}
                >
                  Confirm
                </Button>
              </>
            )}
            {(booking.status === 'Ready for Pickup' || booking.status === 'Upcoming') && (
              <Button
                size="sm"
                variant="primary"
                onClick={(e) => onHandover(e, booking)}
                disabled={isUpdating || Boolean(assetIssue)}
                aria-describedby={assetIssue ? `booking-action-reason-${booking.id}` : undefined}
              >
                {isEarlyHandover ? 'Hand Over Early' : 'Handover'}
              </Button>
            )}
            {(booking.status === 'Active' || booking.status === 'Out for Delivery') && (
              <Button
                size="sm"
                variant="primary"
                onClick={(e) => onMarkReturned(e, booking)}
                disabled={isUpdating || Boolean(assetIssue)}
                aria-describedby={assetIssue ? `booking-action-reason-${booking.id}` : undefined}
              >
                Mark Returned
              </Button>
            )}
            <div className="hidden sm:block">
              <Button size="sm" variant="secondary" onClick={() => onSelect(booking)}>
                Details
              </Button>
            </div>
          </div>
        </div>
        {assetIssue &&
          ['Ready for Pickup', 'Upcoming', 'Active', 'Out for Delivery'].includes(
            booking.status,
          ) && (
            <p
              id={`booking-action-reason-${booking.id}`}
              className="text-warning text-right text-[11px] font-medium"
            >
              {assetIssue.kind === 'missing'
                ? 'Action disabled: linked asset was deleted.'
                : `Action disabled: "${assetIssue.assetName}" is archived.`}
            </p>
          )}
      </div>
    </motion.div>
  );
}

import { isBookingFuture, toLocalDateKey } from '@/lib/utils';
import type { Booking, BookingStatus, DeliveryType } from '@/types';
import { getBookingAssetIssue } from './bookingAvailability';

export interface AgendaItem {
  id: string;
  bookingId: string;
  actionType: 'start' | 'end';
  deliveryType: DeliveryType;
  time: string;
  date: string;
  type: 'DELIVERY' | 'SELF PICKUP' | 'HANDOVER' | 'RETURN';
  assetId?: string;
  assetName: string;
  renter: string;
  status: BookingStatus;
  actionText: string;
  actionCompletedText: string;
  isCompleted: boolean;
  isDisabled: boolean;
  isEarlyHandover: boolean;
  disabledReason: string | null;
  badgeLabel: string;
}

export function buildTodayAgendaItems(
  bookings: ReadonlyArray<Booking>,
  optimisticallyCompletedIds: ReadonlySet<string> = new Set(),
  referenceDate: Date = new Date(),
): AgendaItem[] {
  const todayKey = toLocalDateKey(referenceDate);
  const items: AgendaItem[] = [];

  for (const b of bookings) {
    const startKey = b.rawStartDate ? toLocalDateKey(b.rawStartDate) : '';
    const endKey = b.rawEndDate ? toLocalDateKey(b.rawEndDate) : '';

    if (startKey === todayKey) {
      const id = `start-${b.id}`;
      const isCompleted =
        optimisticallyCompletedIds.has(id) ||
        ['Active', 'Out for Delivery', 'Completed', 'Cancelled'].includes(b.status);
      const assetIssue = isCompleted ? null : getBookingAssetIssue(b);

      items.push({
        id,
        bookingId: b.id,
        actionType: 'start',
        deliveryType: b.deliveryType,
        time: '10:00 AM',
        date: todayKey,
        type: b.deliveryType === 'Delivery' ? 'DELIVERY' : 'SELF PICKUP',
        assetId: b.assetId,
        assetName: b.assetName,
        renter: b.customerName,
        status: b.status,
        actionText: assetIssue
          ? assetIssue.kind === 'missing'
            ? 'Asset Deleted'
            : 'Asset Archived'
          : 'Complete Handover',
        actionCompletedText: 'Handover Completed',
        isCompleted,
        isDisabled: isCompleted || Boolean(assetIssue),
        isEarlyHandover: false,
        disabledReason: assetIssue ? assetIssue.message : null,
        badgeLabel: isCompleted ? 'Handed Over' : b.status,
      });
    }

    if (endKey === todayKey && startKey !== todayKey) {
      const id = `end-${b.id}`;
      const isCompleted =
        optimisticallyCompletedIds.has(id) || ['Completed', 'Cancelled'].includes(b.status);
      const canReturn = ['Active', 'Out for Delivery'].includes(b.status);
      const assetIssue = isCompleted ? null : getBookingAssetIssue(b);
      const disabledReason = isCompleted
        ? null
        : assetIssue
          ? assetIssue.message
          : !canReturn
            ? 'Hand over item before marking returned.'
            : null;

      items.push({
        id,
        bookingId: b.id,
        actionType: 'end',
        deliveryType: b.deliveryType,
        time: '12:00 PM',
        date: todayKey,
        type: 'RETURN',
        assetId: b.assetId,
        assetName: b.assetName,
        renter: b.customerName,
        status: b.status,
        actionText: assetIssue
          ? assetIssue.kind === 'missing'
            ? 'Asset Deleted'
            : 'Asset Archived'
          : canReturn
            ? 'Inspect Return'
            : 'Awaiting Handover',
        actionCompletedText: 'Return Inspected',
        isCompleted,
        isDisabled: isCompleted || !canReturn || Boolean(assetIssue),
        isEarlyHandover: false,
        disabledReason,
        badgeLabel: isCompleted ? b.status : 'In Transit',
      });
    }
  }

  return items;
}

export function buildCalendarAgendaItems(
  bookings: ReadonlyArray<Booking>,
  referenceDate: Date = new Date(),
): AgendaItem[] {
  const items: AgendaItem[] = [];

  for (const b of bookings) {
    const startKey = b.rawStartDate ? toLocalDateKey(b.rawStartDate) : '';
    const endKey = b.rawEndDate ? toLocalDateKey(b.rawEndDate) : '';

    if (startKey) {
      const isHandedOver = ['Active', 'Out for Delivery', 'Completed', 'Cancelled'].includes(
        b.status,
      );
      const isFutureStart = b.rawStartDate ? isBookingFuture(b.rawStartDate, referenceDate) : false;
      const assetIssue = isHandedOver ? null : getBookingAssetIssue(b);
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
        date: startKey,
        type: 'HANDOVER',
        assetId: b.assetId || b.rentedAssets?.[0]?.id,
        assetName: b.assetName,
        renter: b.customerName,
        status: b.status,
        actionText: assetIssue
          ? assetIssue.kind === 'missing'
            ? 'Asset Deleted'
            : 'Asset Archived'
          : isFutureStart
            ? 'Hand Over Early'
            : 'Complete Handover',
        actionCompletedText: b.status === 'Completed' ? 'Handover Completed' : 'Handed Over',
        isCompleted: isHandedOver,
        isDisabled: isHandedOver || Boolean(assetIssue),
        isEarlyHandover: !isHandedOver && isFutureStart,
        disabledReason: assetIssue ? assetIssue.message : null,
        badgeLabel,
      });
    }

    if (endKey) {
      const isReturned = ['Completed', 'Cancelled'].includes(b.status);
      const canReturn = ['Active', 'Out for Delivery'].includes(b.status);
      const assetIssue = isReturned ? null : getBookingAssetIssue(b);
      const disabledReason = isReturned
        ? null
        : assetIssue
          ? assetIssue.message
          : !canReturn
            ? 'Hand over item before marking returned.'
            : null;

      items.push({
        id: `end-${b.id}`,
        bookingId: b.id,
        actionType: 'end',
        deliveryType: b.deliveryType,
        time: '12:00 PM',
        date: endKey,
        type: 'RETURN',
        assetId: b.assetId || b.rentedAssets?.[0]?.id,
        assetName: b.assetName,
        renter: b.customerName,
        status: b.status,
        actionText: assetIssue
          ? assetIssue.kind === 'missing'
            ? 'Asset Deleted'
            : 'Asset Archived'
          : canReturn
            ? 'Complete Return'
            : 'Awaiting Handover',
        actionCompletedText: b.status === 'Cancelled' ? 'Cancelled' : 'Return Completed',
        isCompleted: isReturned,
        isDisabled: isReturned || !canReturn || Boolean(assetIssue),
        isEarlyHandover: false,
        disabledReason,
        badgeLabel: b.status,
      });
    }
  }

  return items;
}

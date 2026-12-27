import { getBookingLedger } from '@/api/mappers';
import type { Booking } from '@/types';

export interface CustomerBookingStats {
  /** Non-draft, non-cancelled bookings counted in customer totals. */
  bookingCount: number;
  /** Currently Active or Out for Delivery bookings. */
  activeCount: number;
  /** Sum of ledger.totalCharged across non-draft, non-cancelled bookings. */
  totalBilled: number;
  /** Sum of ledger.collected across non-draft, non-cancelled bookings. */
  collected: number;
  /** Sum of ledger.amountDue across non-draft, non-cancelled bookings. */
  outstanding: number;
  /** Sum of ledger.overpaid across non-draft, non-cancelled bookings. */
  overpaid: number;
  /** Count of cancelled bookings (excluded from main totals). */
  cancelledCount: number;
  /** Sum of ledger.totalCharged across cancelled bookings (shown separately if non-zero). */
  cancelledBilled: number;
  /** Sum of ledger.collected across cancelled bookings (shown separately if non-zero). */
  cancelledCollected: number;
  /** Sum of ledger.amountDue across cancelled bookings (shown separately if non-zero). */
  cancelledDue: number;
}

function toPaise(amount: number): number {
  const safe = Number(amount);
  if (!Number.isFinite(safe)) return 0;
  return Math.round(safe * 100);
}

function fromPaise(paise: number): number {
  return paise / 100;
}

export function emptyCustomerBookingStats(): CustomerBookingStats {
  return {
    bookingCount: 0,
    activeCount: 0,
    totalBilled: 0,
    collected: 0,
    outstanding: 0,
    overpaid: 0,
    cancelledCount: 0,
    cancelledBilled: 0,
    cancelledCollected: 0,
    cancelledDue: 0,
  };
}

/**
 * Presentation-only aggregate helper (integer paise, zero ledger mutations).
 * Strictly excludes Draft and Cancelled bookings from main customer totals so
 * `totalBilled - collected + overpaid === outstanding` reconciles identically
 * to the exact paisa. Cancelled booking amounts are surfaced separately.
 */
export function computeCustomerBookingStats(
  bookings: ReadonlyArray<Booking>,
): CustomerBookingStats {
  let bookingCount = 0;
  let activeCount = 0;
  let totalBilledPaise = 0;
  let collectedPaise = 0;
  let outstandingPaise = 0;
  let overpaidPaise = 0;
  let cancelledCount = 0;
  let cancelledBilledPaise = 0;
  let cancelledCollectedPaise = 0;
  let cancelledDuePaise = 0;

  for (const b of bookings) {
    if (b.status === 'Draft') continue;

    const ledger = getBookingLedger(b);
    if (b.status === 'Cancelled') {
      cancelledCount += 1;
      cancelledBilledPaise += toPaise(ledger.totalCharged);
      cancelledCollectedPaise += toPaise(ledger.collected);
      cancelledDuePaise += toPaise(ledger.amountDue);
      continue;
    }

    bookingCount += 1;
    if (b.status === 'Active' || b.status === 'Out for Delivery') {
      activeCount += 1;
    }
    totalBilledPaise += toPaise(ledger.totalCharged);
    collectedPaise += toPaise(ledger.collected);
    outstandingPaise += toPaise(ledger.amountDue);
    overpaidPaise += toPaise(ledger.overpaid);
  }

  return {
    bookingCount,
    activeCount,
    totalBilled: fromPaise(totalBilledPaise),
    collected: fromPaise(collectedPaise),
    outstanding: fromPaise(outstandingPaise),
    overpaid: fromPaise(overpaidPaise),
    cancelledCount,
    cancelledBilled: fromPaise(cancelledBilledPaise),
    cancelledCollected: fromPaise(cancelledCollectedPaise),
    cancelledDue: fromPaise(cancelledDuePaise),
  };
}

/**
 * Groups bookings by customerId and computes reconciled CustomerBookingStats per customer.
 */
export function buildCustomerStatsMap(
  bookings: ReadonlyArray<Booking>,
): Record<string, CustomerBookingStats> {
  const grouped = new Map<string, Booking[]>();
  for (const b of bookings) {
    if (!b.customerId) continue;
    const list = grouped.get(b.customerId);
    if (list) list.push(b);
    else grouped.set(b.customerId, [b]);
  }

  const map: Record<string, CustomerBookingStats> = {};
  for (const [customerId, list] of grouped.entries()) {
    map[customerId] = computeCustomerBookingStats(list);
  }
  return map;
}

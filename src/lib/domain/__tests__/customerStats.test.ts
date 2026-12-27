import { describe, expect, it } from 'vitest';
import {
  buildCustomerStatsMap,
  computeCustomerBookingStats,
} from '@/lib/domain/customerStats';
import type { Booking, PaymentLedgerSummary } from '@/types';

function makeBooking(
  overrides: Partial<Booking> & { id: string; status: Booking['status']; ledger: PaymentLedgerSummary },
): Booking {
  return {
    customerId: 'cust-1',
    customerName: 'Test Customer',
    customerEmail: 'test@example.com',
    customerTier: 'Standard',
    assetName: 'Camera',
    startDate: '27 Dec 2026',
    endDate: '27 Dec 2026',
    details: '',
    total: overrides.ledger.totalCharged,
    deliveryType: 'Pickup',
    insuranceType: 'None',
    ...overrides,
  };
}

function makeLedger(partial: Partial<PaymentLedgerSummary>): PaymentLedgerSummary {
  const rentCharged = partial.rentCharged ?? 0;
  const lateFees = partial.lateFees ?? 0;
  const damageFees = partial.damageFees ?? 0;
  const extraFees = partial.extraFees ?? lateFees + damageFees;
  const totalCharged = partial.totalCharged ?? rentCharged + extraFees;
  const paymentsCollected = partial.paymentsCollected ?? 0;
  const depositApplied = partial.depositApplied ?? 0;
  const collected = partial.collected ?? paymentsCollected + depositApplied;
  const amountDue = partial.amountDue ?? Math.max(0, totalCharged - collected);
  const overpaid = partial.overpaid ?? Math.max(0, collected - totalCharged);
  const depositHeld = partial.depositHeld ?? 0;
  const depositRefunded = partial.depositRefunded ?? 0;
  const depositBalance =
    partial.depositBalance ?? Math.max(0, depositHeld - depositRefunded - depositApplied);
  return {
    rentCharged,
    lateFees,
    damageFees,
    extraFees,
    totalCharged,
    paymentsCollected,
    depositApplied,
    collected,
    amountDue,
    overpaid,
    depositHeld,
    depositRefunded,
    depositBalance,
  };
}

describe('computeCustomerBookingStats', () => {
  it('excludes cancelled bookings from totals and reconciles exactly (S1TEST live fixture: ₹8,330 - ₹4,700 = ₹3,630)', () => {
    const bookings: Booking[] = [
      makeBooking({
        id: 'b1',
        status: 'Completed',
        ledger: makeLedger({ rentCharged: 4200, paymentsCollected: 4200, amountDue: 0 }),
      }),
      makeBooking({
        id: 'b2',
        status: 'Active',
        ledger: makeLedger({ rentCharged: 2950, paymentsCollected: 500, amountDue: 2450 }),
      }),
      makeBooking({
        id: 'b3',
        status: 'Ready for Pickup',
        ledger: makeLedger({ rentCharged: 1180, paymentsCollected: 0, amountDue: 1180 }),
      }),
      // Cancelled booking with ₹500 collected — must NOT inflate main Collected from ₹4,700 to ₹5,200
      makeBooking({
        id: 'b4-cancelled',
        status: 'Cancelled',
        ledger: makeLedger({
          rentCharged: 0,
          totalCharged: 0,
          paymentsCollected: 500,
          collected: 500,
          amountDue: 0,
          overpaid: 500,
        }),
      }),
      // Draft booking — excluded completely
      makeBooking({
        id: 'b5-draft',
        status: 'Draft',
        ledger: makeLedger({ rentCharged: 0, totalCharged: 0, paymentsCollected: 0, amountDue: 0 }),
      }),
    ];

    const stats = computeCustomerBookingStats(bookings);
    expect(stats.bookingCount).toBe(3);
    expect(stats.activeCount).toBe(1);
    expect(stats.totalBilled).toBe(8330);
    expect(stats.collected).toBe(4700);
    expect(stats.outstanding).toBe(3630);
    expect(stats.totalBilled - stats.collected).toBe(stats.outstanding);
    expect(stats.cancelledCount).toBe(1);
    expect(stats.cancelledCollected).toBe(500);
    expect(stats.cancelledBilled).toBe(0);
    expect(stats.cancelledDue).toBe(0);
  });

  it('keeps customer totals at ₹0 when all bookings are cancelled and tracks cancelled receipts separately', () => {
    const stats = computeCustomerBookingStats([
      makeBooking({
        id: 'c1',
        status: 'Cancelled',
        ledger: makeLedger({ totalCharged: 0, paymentsCollected: 1000, collected: 1000, amountDue: 0, overpaid: 1000 }),
      }),
      makeBooking({
        id: 'c2',
        status: 'Cancelled',
        ledger: makeLedger({ totalCharged: 0, paymentsCollected: 1000, collected: 1000, amountDue: 0, overpaid: 1000 }),
      }),
    ]);

    expect(stats.bookingCount).toBe(0);
    expect(stats.totalBilled).toBe(0);
    expect(stats.collected).toBe(0);
    expect(stats.outstanding).toBe(0);
    expect(stats.cancelledCount).toBe(2);
    expect(stats.cancelledCollected).toBe(2000);
  });

  it('matches the FRESH exact money fixture (₹4,200 billed, ₹4,200 collected, ₹0 due)', () => {
    const stats = computeCustomerBookingStats([
      makeBooking({
        id: 'fresh-1',
        status: 'Completed',
        ledger: makeLedger({
          rentCharged: 2950,
          lateFees: 500,
          damageFees: 750,
          extraFees: 1250,
          totalCharged: 4200,
          paymentsCollected: 1000,
          depositApplied: 3200,
          collected: 4200,
          amountDue: 0,
          depositHeld: 5000,
          depositRefunded: 0,
          depositBalance: 1800,
        }),
      }),
    ]);

    expect(stats.totalBilled).toBe(4200);
    expect(stats.collected).toBe(4200);
    expect(stats.outstanding).toBe(0);
    expect(stats.totalBilled - stats.collected).toBe(stats.outstanding);
  });

  it('groups reconciled stats per customer via buildCustomerStatsMap and stays exact in integer paise', () => {
    const map = buildCustomerStatsMap([
      makeBooking({
        id: 'a1',
        customerId: 'cust-a',
        status: 'Active',
        ledger: makeLedger({ totalCharged: 0.3, paymentsCollected: 0.1, collected: 0.1, amountDue: 0.2 }),
      }),
      makeBooking({
        id: 'b1',
        customerId: 'cust-b',
        status: 'Active',
        ledger: makeLedger({ totalCharged: 1180, paymentsCollected: 200, collected: 200, amountDue: 980 }),
      }),
      makeBooking({
        id: 'b2',
        customerId: 'cust-b',
        status: 'Cancelled',
        ledger: makeLedger({ totalCharged: 0, paymentsCollected: 500, collected: 500, amountDue: 0 }),
      }),
    ]);

    expect(map['cust-a'].totalBilled).toBe(0.3);
    expect(map['cust-a'].collected).toBe(0.1);
    expect(map['cust-a'].outstanding).toBe(0.2);
    expect(map['cust-b'].totalBilled).toBe(1180);
    expect(map['cust-b'].collected).toBe(200);
    expect(map['cust-b'].outstanding).toBe(980);
    expect(map['cust-b'].cancelledCollected).toBe(500);
  });
});

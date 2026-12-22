import {
  DEFAULT_HANDOVER_HOUR,
  DEFAULT_HANDOVER_MINUTE,
  DEFAULT_RETURN_HOUR,
  DEFAULT_RETURN_MINUTE,
  LATE_FEE_GRACE_MINUTES,
} from '@/constants';
import { parseLocalDate } from '@/lib/utils';
import type { Booking } from '@/types';

export interface LateFeeCalculation {
  scheduledReturnAt: Date;
  actualReturnAt: Date;
  isLate: boolean;
  rawOverdueMinutes: number;
  billableOverdueMinutes: number;
  billableOverdueHours: number;
  dailyRateSum: number;
  hourlyRate: number;
  calculatedFee: number;
  overdueLabel: string;
  explanation: string;
}

/**
 * Formats a Date into local `YYYY-MM-DDTHH:mm` for `<input type="datetime-local">`.
 */
export function formatDateTimeLocalInput(date: Date = new Date()): string {
  if (isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

/**
 * Builds a default local Date on a given calendar date at the given hour/minute.
 */
export function toLocalDateWithTime(
  dateInput: Date | string,
  hour = DEFAULT_HANDOVER_HOUR,
  minute = DEFAULT_HANDOVER_MINUTE,
): Date {
  const parsed = parseLocalDate(dateInput);
  if (isNaN(parsed.getTime())) return new Date(NaN);
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), hour, minute, 0, 0);
}

/**
 * Resolves a booking's canonical scheduled return timestamp (12:00 PM local on the end date).
 */
export function getScheduledReturnAt(rawEndDate: Date | string): Date {
  return toLocalDateWithTime(rawEndDate, DEFAULT_RETURN_HOUR, DEFAULT_RETURN_MINUTE);
}

/**
 * True when an active/in-delivery booking is past its canonical scheduled return time + grace period.
 */
export function isBookingOverdueReturn(
  booking: Pick<Booking, 'status' | 'rawEndDate' | 'endDate'>,
  referenceDate: Date = new Date(),
  graceMinutes = LATE_FEE_GRACE_MINUTES,
): boolean {
  if (booking.status !== 'Active' && booking.status !== 'Out for Delivery') return false;
  const target = booking.rawEndDate || booking.endDate;
  if (!target) return false;
  const scheduled = getScheduledReturnAt(target);
  if (isNaN(scheduled.getTime())) return false;
  return referenceDate.getTime() > scheduled.getTime() + graceMinutes * 60000;
}

/**
 * Sum of daily rental rates for all assets on a booking.
 */
export function getBookingDailyRateSum(
  booking: Pick<Booking, 'rentedAssets' | 'subtotal' | 'rawStartDate' | 'startDate' | 'rawEndDate' | 'endDate'>,
): number {
  const fromAssets = (booking.rentedAssets || []).reduce(
    (sum, a) => sum + (Number.isFinite(a.rate) ? a.rate : 0),
    0,
  );
  if (fromAssets > 0) return fromAssets;
  if (booking.subtotal && booking.subtotal > 0) {
    const start = parseLocalDate(booking.rawStartDate || booking.startDate);
    const end = parseLocalDate(booking.rawEndDate || booking.endDate);
    if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
      const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      const days = Math.max(
        1,
        Math.round((endDay.getTime() - startDay.getTime()) / (24 * 60 * 60 * 1000)) + 1,
      );
      return booking.subtotal / days;
    }
  }
  return 0;
}

function formatDurationMinutes(totalMinutes: number): string {
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0 && days === 0) parts.push(`${mins}m`);
  return parts.join(' ') || '0m';
}

/**
 * Calculates late return fee using hourly proration:
 *   (dailyRateSum / 24) × ceil(billableOverdueHours), rounded to nearest whole rupee.
 * Default grace period is 60 minutes.
 */
export function calculateLateFee(params: {
  scheduledEndDate: Date | string;
  actualReturnAt: Date | string;
  dailyRateSum: number;
  graceMinutes?: number;
  currencySymbol?: string;
}): LateFeeCalculation {
  const graceMinutes = params.graceMinutes ?? LATE_FEE_GRACE_MINUTES;
  const sym = params.currencySymbol ?? '₹';
  const scheduledReturnAt = getScheduledReturnAt(params.scheduledEndDate);
  const actualReturnAt =
    params.actualReturnAt instanceof Date ? params.actualReturnAt : new Date(params.actualReturnAt);
  const dailyRateSum =
    Number.isFinite(params.dailyRateSum) && params.dailyRateSum > 0 ? params.dailyRateSum : 0;
  const hourlyRate = dailyRateSum / 24;

  if (isNaN(scheduledReturnAt.getTime()) || isNaN(actualReturnAt.getTime())) {
    return {
      scheduledReturnAt,
      actualReturnAt,
      isLate: false,
      rawOverdueMinutes: 0,
      billableOverdueMinutes: 0,
      billableOverdueHours: 0,
      dailyRateSum,
      hourlyRate,
      calculatedFee: 0,
      overdueLabel: '0m',
      explanation: 'Invalid return timestamp.',
    };
  }

  const diffMs = actualReturnAt.getTime() - scheduledReturnAt.getTime();
  const rawOverdueMinutes = Math.max(0, Math.floor(diffMs / 60000));
  const overdueLabel = formatDurationMinutes(rawOverdueMinutes);

  if (rawOverdueMinutes <= graceMinutes) {
    return {
      scheduledReturnAt,
      actualReturnAt,
      isLate: false,
      rawOverdueMinutes,
      billableOverdueMinutes: 0,
      billableOverdueHours: 0,
      dailyRateSum,
      hourlyRate,
      calculatedFee: 0,
      overdueLabel,
      explanation:
        rawOverdueMinutes > 0
          ? `${overdueLabel} past due (within ${graceMinutes}m grace period) — no late fee.`
          : 'Returned on time — no late fee.',
    };
  }

  const billableOverdueMinutes = rawOverdueMinutes - graceMinutes;
  const billableOverdueHours = Math.ceil(billableOverdueMinutes / 60);
  const calculatedFee = Math.round(hourlyRate * billableOverdueHours);
  const explanation = `${overdueLabel} overdue (${formatDurationMinutes(billableOverdueMinutes)} past ${graceMinutes}m grace) · ${billableOverdueHours}h × ${sym}${hourlyRate.toFixed(2)}/hr`;

  return {
    scheduledReturnAt,
    actualReturnAt,
    isLate: true,
    rawOverdueMinutes,
    billableOverdueMinutes,
    billableOverdueHours,
    dailyRateSum,
    hourlyRate,
    calculatedFee,
    overdueLabel,
    explanation,
  };
}

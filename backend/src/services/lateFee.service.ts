export const DEFAULT_HANDOVER_HOUR = 10;
export const DEFAULT_HANDOVER_MINUTE = 0;
export const DEFAULT_RETURN_HOUR = 12;
export const DEFAULT_RETURN_MINUTE = 0;
export const LATE_FEE_GRACE_MINUTES = 60;
export const LATE_FEE_MODE = 'hourly_prorated' as const;

export interface LateFeeCalculation {
  scheduledReturnAt: Date;
  actualReturnAt: Date;
  isLate: boolean;
  rawOverdueMinutes: number;
  billableOverdueMinutes: number;
  billableOverdueHours: number;
  dailyRateSum: number;
  calculatedFee: number;
}

/**
 * Resolves a booking's canonical scheduled return timestamp (12:00 PM local on the end date).
 */
export function getScheduledReturnAt(
  rawEndDate: Date | string,
  returnHour = DEFAULT_RETURN_HOUR,
  returnMinute = DEFAULT_RETURN_MINUTE,
): Date {
  const parsed = rawEndDate instanceof Date ? rawEndDate : new Date(rawEndDate);
  if (isNaN(parsed.getTime())) return new Date(NaN);
  return new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
    returnHour,
    returnMinute,
    0,
    0,
  );
}

/**
 * Calculates late fee using hourly proration:
 *   dailyRateSum / 24 × ceil(billableOverdueHours), rounded to the nearest whole rupee.
 * Uses a 60-minute default grace period.
 */
export function calculateLateFee(params: {
  scheduledEndDate: Date | string;
  actualReturnAt: Date | string;
  dailyRateSum: number;
  graceMinutes?: number;
  returnHour?: number;
  returnMinute?: number;
}): LateFeeCalculation {
  const graceMinutes = params.graceMinutes ?? LATE_FEE_GRACE_MINUTES;
  const scheduledReturnAt = getScheduledReturnAt(
    params.scheduledEndDate,
    params.returnHour ?? DEFAULT_RETURN_HOUR,
    params.returnMinute ?? DEFAULT_RETURN_MINUTE,
  );
  const actualReturnAt =
    params.actualReturnAt instanceof Date ? params.actualReturnAt : new Date(params.actualReturnAt);
  const dailyRateSum =
    Number.isFinite(params.dailyRateSum) && params.dailyRateSum > 0 ? params.dailyRateSum : 0;

  if (isNaN(scheduledReturnAt.getTime()) || isNaN(actualReturnAt.getTime())) {
    return {
      scheduledReturnAt,
      actualReturnAt,
      isLate: false,
      rawOverdueMinutes: 0,
      billableOverdueMinutes: 0,
      billableOverdueHours: 0,
      dailyRateSum,
      calculatedFee: 0,
    };
  }

  const diffMs = actualReturnAt.getTime() - scheduledReturnAt.getTime();
  const rawOverdueMinutes = Math.max(0, Math.floor(diffMs / 60000));

  if (rawOverdueMinutes <= graceMinutes) {
    return {
      scheduledReturnAt,
      actualReturnAt,
      isLate: false,
      rawOverdueMinutes,
      billableOverdueMinutes: 0,
      billableOverdueHours: 0,
      dailyRateSum,
      calculatedFee: 0,
    };
  }

  const billableOverdueMinutes = rawOverdueMinutes - graceMinutes;
  const billableOverdueHours = Math.ceil(billableOverdueMinutes / 60);
  const calculatedFee = Math.round((dailyRateSum / 24) * billableOverdueHours);

  return {
    scheduledReturnAt,
    actualReturnAt,
    isLate: true,
    rawOverdueMinutes,
    billableOverdueMinutes,
    billableOverdueHours,
    dailyRateSum,
    calculatedFee,
  };
}

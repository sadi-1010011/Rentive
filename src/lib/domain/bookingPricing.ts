import { DELIVERY_FEE, INSURANCE_RATES } from '@/constants';
import type { Asset, DeliveryType, DiscountType, InsuranceType } from '@/types';
import { calculateBillableDuration } from './bookingTime';

export interface BookingPricingInput {
  assets: ReadonlyArray<Pick<Asset, 'rate'>>;
  startDate: Date | string;
  endDate: Date | string;
  deliveryType: DeliveryType;
  insuranceType: InsuranceType;
  discountType: DiscountType;
  discountValue: number | string;
  taxEnabled?: boolean;
  taxRate?: number;
  deliveryFeeOverride?: number;
  insuranceRatesOverride?: Record<'Premium' | 'Basic' | 'None', number>;
  billableDaysOverride?: number | null;
}

export interface BookingPricingResult {
  days: number;
  durationMinutes: number;
  durationHours: number;
  graceApplied: boolean;
  durationLabel: string;
  dailyRateSum: number;
  subtotal: number;
  deliveryFee: number;
  insuranceFee: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
}

export function calculateDiscountAmount(
  subtotal: number,
  discountType: DiscountType,
  discountValue: number | string,
): number {
  const numericVal =
    typeof discountValue === 'number' ? discountValue : parseFloat(discountValue) || 0;
  if (!Number.isFinite(numericVal) || numericVal <= 0) return 0;
  if (discountType === 'Percentage') {
    return (subtotal * Math.min(100, numericVal)) / 100;
  }
  return Math.min(subtotal, numericVal);
}

export function calculateBookingPricing(input: BookingPricingInput): BookingPricingResult {
  const duration = calculateBillableDuration(input.startDate, input.endDate);
  const days =
    input.billableDaysOverride && input.billableDaysOverride >= 1
      ? Math.floor(input.billableDaysOverride)
      : duration.billableDays;
  const dailyRateSum = input.assets.reduce((sum, asset) => sum + asset.rate, 0);
  const subtotal = dailyRateSum * days;
  const resolvedDeliveryFee = input.deliveryFeeOverride ?? DELIVERY_FEE;
  const deliveryFee = input.deliveryType === 'Delivery' ? resolvedDeliveryFee : 0;
  const ratesMap = input.insuranceRatesOverride ?? INSURANCE_RATES;
  const insurancePerDay = ratesMap[input.insuranceType] ?? 0;
  const insuranceFee = insurancePerDay * days * input.assets.length;
  const discountAmount = calculateDiscountAmount(subtotal, input.discountType, input.discountValue);
  const preTaxTotal = Math.max(0, subtotal + deliveryFee + insuranceFee - discountAmount);

  const effectiveTaxRate =
    input.taxEnabled && input.taxRate && input.taxRate > 0 ? Math.min(100, input.taxRate) : 0;
  const taxAmount =
    effectiveTaxRate > 0 ? Math.round(((preTaxTotal * effectiveTaxRate) / 100) * 100) / 100 : 0;
  const total = Math.max(0, Math.round((preTaxTotal + taxAmount) * 100) / 100);

  return {
    days,
    durationMinutes: duration.durationMinutes,
    durationHours: duration.durationHours,
    graceApplied: duration.graceApplied,
    durationLabel: duration.label,
    dailyRateSum,
    subtotal,
    deliveryFee,
    insuranceFee,
    discountAmount,
    taxRate: effectiveTaxRate,
    taxAmount,
    total,
  };
}

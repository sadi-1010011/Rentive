import { DELIVERY_FEE, INSURANCE_RATES } from '@/constants';
import { getInclusiveRentalDays } from '@/lib/utils';
import type { Asset, DeliveryType, DiscountType, InsuranceType } from '@/types';

export interface BookingPricingInput {
  assets: ReadonlyArray<Pick<Asset, 'rate'>>;
  startDate: Date | string;
  endDate: Date | string;
  deliveryType: DeliveryType;
  insuranceType: InsuranceType;
  discountType: DiscountType;
  discountValue: number | string;
}

export interface BookingPricingResult {
  days: number;
  dailyRateSum: number;
  subtotal: number;
  deliveryFee: number;
  insuranceFee: number;
  discountAmount: number;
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
    return (subtotal * numericVal) / 100;
  }
  return numericVal;
}

export function calculateBookingPricing(input: BookingPricingInput): BookingPricingResult {
  const days = getInclusiveRentalDays(input.startDate, input.endDate);
  const dailyRateSum = input.assets.reduce((sum, asset) => sum + asset.rate, 0);
  const subtotal = dailyRateSum * days;
  const deliveryFee = input.deliveryType === 'Delivery' ? DELIVERY_FEE : 0;
  const insurancePerDay = INSURANCE_RATES[input.insuranceType] ?? 0;
  const insuranceFee = insurancePerDay * days * input.assets.length;
  const discountAmount = calculateDiscountAmount(subtotal, input.discountType, input.discountValue);
  const total = Math.max(0, subtotal + deliveryFee + insuranceFee - discountAmount);

  return {
    days,
    dailyRateSum,
    subtotal,
    deliveryFee,
    insuranceFee,
    discountAmount,
    total,
  };
}

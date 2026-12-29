import {
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle,
  Info,
  Mail,
  Phone,
  Shield,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { DELIVERY_FEE } from '@/constants';
import { computeGstSplit, formatShopDateTime, getTimezoneLabel } from '@/lib/domain';
import { formatCurrency } from '@/lib/utils';
import type { Asset, Customer, DeliveryType, DiscountType } from '@/types';
import { WizardActionBar } from './WizardActionBar';
import type { WizardStepNumber } from './WizardStepper';

interface ReviewStepProps {
  customer: Customer | null;
  selectedAssets: Asset[];
  startDate: string;
  endDate: string;
  pickupTimeLabel?: string;
  returnTimeLabel?: string;
  timezone?: string | null;
  timezoneLabel?: string;
  durationLabel?: string;
  durationDays: number;
  deliveryType: DeliveryType;
  discountType: DiscountType;
  discountValue: string;
  discountAmount: number;
  rentSubtotal: number;
  deliveryFee?: number;
  taxName?: string;
  taxRate?: number;
  taxAmount?: number;
  shopState?: string;
  shopGstin?: string;
  placeOfSupply?: string;
  netTotal: number;
  advanceNum: number;
  depositNum: number;
  balanceDue: number;
  payingNow: number;
  currencySymbol: string;
  isEditingDraft: boolean;
  isSubmitting: boolean;
  showMobilePortal: boolean;
  actualHandoverAt?: string | null;
  onEditStep: (step: WizardStepNumber) => void;
  onConfirmBooking: (isDraft: boolean) => void;
}

// Uses shared formatCurrency from @/lib/utils (no duplicate formatter).

export function ReviewStep({
  customer,
  selectedAssets,
  startDate,
  endDate,
  pickupTimeLabel,
  returnTimeLabel,
  timezone,
  timezoneLabel,
  durationLabel,
  durationDays,
  deliveryType,
  discountType,
  discountValue,
  discountAmount,
  rentSubtotal,
  deliveryFee = DELIVERY_FEE,
  taxName = 'GST',
  taxRate = 0,
  taxAmount = 0,
  shopState,
  shopGstin,
  placeOfSupply,
  netTotal,
  advanceNum,
  depositNum,
  balanceDue,
  payingNow,
  currencySymbol,
  isEditingDraft,
  isSubmitting,
  showMobilePortal,
  actualHandoverAt,
  onEditStep,
  onConfirmBooking,
}: ReviewStepProps) {
  const gstSplit = computeGstSplit({
    taxAmount,
    taxRate,
    taxName,
    shopState,
    shopGstin,
    placeOfSupply,
  });

  const groupedEquipment = Object.values(
    selectedAssets.reduce(
      (acc, asset) => {
        if (!acc[asset.name]) acc[asset.name] = { ...asset, quantity: 1 };
        else acc[asset.name].quantity += 1;
        return acc;
      },
      {} as Record<string, Asset & { quantity: number }>,
    ),
  );

  const resolvedTzLabel = timezoneLabel || getTimezoneLabel(timezone);
  const formatTimeWithTz = (label: string) =>
    resolvedTzLabel && !label.toUpperCase().includes(resolvedTzLabel.toUpperCase())
      ? `${label} ${resolvedTzLabel}`
      : label;

  return (
    <div className="animate-fadeIn grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-6">
      <div className="space-y-4 lg:col-span-7">
        <section className="bg-surface border-edge space-y-3.5 rounded-2xl border p-4 shadow-sm md:p-5">
          <div className="border-edge flex items-center justify-between border-b pb-2.5">
            <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
              Client Information
            </h3>
            <button
              type="button"
              onClick={() => onEditStep(1)}
              className="text-brand cursor-pointer text-xs font-bold hover:underline"
            >
              Edit
            </button>
          </div>
          <div className="flex items-center gap-3.5">
            <img
              src={
                customer?.avatar ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(customer?.name || 'C')}&background=F3F4F6&color=4B5563`
              }
              alt={customer?.name}
              className="border-edge h-11 w-11 shrink-0 rounded-full border object-cover shadow-xs md:h-12 md:w-12"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <h4 className="text-ink truncate text-base font-bold">{customer?.name}</h4>
              <span className="text-brand mt-0.5 inline-flex items-center gap-1 text-xs font-semibold">
                <Shield className="h-3.5 w-3.5 shrink-0" /> {customer?.tier} Member
              </span>
            </div>
          </div>
          <div className="border-edge text-ink-subtle flex flex-col gap-1.5 border-t pt-2.5 text-xs sm:flex-row sm:flex-wrap sm:gap-x-5">
            <div className="flex min-w-0 items-center gap-2">
              <Mail className="text-ink-muted h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{customer?.email}</span>
            </div>
            {customer?.phone && (
              <div className="flex min-w-0 items-center gap-2">
                <Phone className="text-ink-muted h-3.5 w-3.5 shrink-0" />
                <span className="truncate tabular-nums">{customer.phone}</span>
              </div>
            )}
          </div>
        </section>

        <section className="bg-surface border-edge space-y-3.5 rounded-2xl border p-4 shadow-sm md:p-5">
          <div className="border-edge flex items-center justify-between border-b pb-2.5">
            <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
              Rental Period
            </h3>
            <button
              type="button"
              onClick={() => onEditStep(3)}
              className="text-brand cursor-pointer text-xs font-bold hover:underline"
            >
              Edit
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-ink-muted block text-[10px] font-bold uppercase">Pickup</span>
              <span className="text-ink block text-sm font-bold tabular-nums sm:text-xl">
                {startDate}
              </span>
              <span className="text-ink-subtle block text-xs tabular-nums">
                {formatTimeWithTz(pickupTimeLabel || '10:00 AM')}
              </span>
            </div>
            <div className="bg-surface-subtle text-ink-subtle flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
              <ArrowRight className="h-4 w-4" />
            </div>
            <div className="min-w-0 text-right">
              <span className="text-ink-muted block text-[10px] font-bold uppercase">Return</span>
              <span className="text-ink block text-sm font-bold tabular-nums sm:text-xl">
                {endDate}
              </span>
              <span className="text-ink-subtle block text-xs tabular-nums">
                {formatTimeWithTz(returnTimeLabel || '12:00 PM')}
              </span>
            </div>
          </div>
          <div className="bg-surface-subtle flex items-center justify-center gap-2 rounded-xl p-2.5">
            <CalendarIcon className="text-brand h-4 w-4" />
            <span className="text-ink text-xs font-bold tabular-nums">
              {durationLabel || `Total Duration: ${durationDays} Day${durationDays !== 1 ? 's' : ''}`}
            </span>
          </div>
          {actualHandoverAt && (
            <div className="border-warning-border bg-warning-tint text-warning rounded-xl border px-3 py-2 text-center text-xs font-semibold">
              Already handed over — recorded at{' '}
              <span className="tabular-nums">
                {formatShopDateTime(actualHandoverAt, timezone)}
              </span>
            </div>
          )}
        </section>

        <section className="bg-surface border-edge space-y-3.5 rounded-2xl border p-4 shadow-sm md:p-5">
          <div className="border-edge flex items-center justify-between border-b pb-2.5">
            <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
              Selected Equipment
            </h3>
            <button
              type="button"
              onClick={() => onEditStep(2)}
              className="text-brand cursor-pointer text-xs font-bold hover:underline"
            >
              Edit
            </button>
          </div>
          <div className="space-y-3">
            {groupedEquipment.map((group) => (
              <div key={group.id} className="flex gap-3">
                <img
                  src={group.image}
                  alt={group.name}
                  className="border-edge h-14 w-14 shrink-0 rounded-xl border object-cover sm:h-16 sm:w-16"
                  referrerPolicy="no-referrer"
                />
                <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                  <div className="min-w-0">
                    <span className="text-ink block truncate text-sm font-bold">{group.name}</span>
                    <span className="text-ink-subtle block truncate font-mono text-xs">
                      {group.sku} {group.quantity > 1 && `(${group.quantity} units)`}
                    </span>
                  </div>
                  <div className="text-ink-subtle flex items-end justify-between gap-2 pt-1 text-xs tabular-nums">
                    <span>
                      {group.quantity}x @ {currencySymbol}
                      {group.rate.toLocaleString('en-IN')}/day
                    </span>
                    <strong className="text-ink tabular-nums">
                      {formatCurrency(group.rate * group.quantity * durationDays, currencySymbol)}
                    </strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
        <section className="bg-surface-muted border-edge-strong space-y-3 rounded-2xl border p-4 md:p-5">
          <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
            Payment Summary
          </h3>

          <div className="text-ink-subtle flex items-center justify-between gap-2 text-sm tabular-nums">
            <span className="min-w-0">
              Rent ({selectedAssets.length} item{selectedAssets.length !== 1 ? 's' : ''} &times;{' '}
              {durationDays}d)
            </span>
            <span className="shrink-0">{formatCurrency(rentSubtotal, currencySymbol)}</span>
          </div>

          {deliveryType === 'Delivery' && (
            <div className="text-ink-subtle flex items-center justify-between gap-2 text-sm tabular-nums">
              <span className="min-w-0">Delivery Courier Fee</span>
              <span className="shrink-0">{formatCurrency(deliveryFee, currencySymbol)}</span>
            </div>
          )}

          {parseFloat(discountValue) > 0 && (
            <div className="text-success flex items-center justify-between gap-2 text-sm font-bold tabular-nums">
              <span className="min-w-0">
                Discount (
                {discountType === 'Percentage'
                  ? `${discountValue}%`
                  : `${currencySymbol}${discountValue}`}
                )
              </span>
              <span className="shrink-0">-{formatCurrency(discountAmount, currencySymbol)}</span>
            </div>
          )}

          {taxAmount > 0 && (
            <>
              {gstSplit.placeOfSupply && (
                <div className="text-ink-muted flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0">Place of Supply</span>
                  <span className="text-ink text-right font-medium">
                    {gstSplit.placeOfSupply.name} ({gstSplit.placeOfSupply.code})
                  </span>
                </div>
              )}
              {gstSplit.lines.map((line) => (
                <div
                  key={line.label}
                  className="text-ink-subtle flex items-center justify-between gap-2 text-sm tabular-nums"
                >
                  <span className="min-w-0">{line.label}</span>
                  <span className="shrink-0">{formatCurrency(line.amount, currencySymbol)}</span>
                </div>
              ))}
              <p className="text-ink-muted text-[11px]">
                Rental prices are GST-exclusive (tax added above).
              </p>
            </>
          )}

          <div className="text-ink border-edge-strong flex items-center justify-between gap-2 border-t pt-2.5 text-sm font-bold tabular-nums">
            <span className="min-w-0">Net Rent Payable</span>
            <span className="shrink-0">{formatCurrency(netTotal, currencySymbol)}</span>
          </div>

          {advanceNum > 0 && (
            <div className="text-ink-subtle flex items-center justify-between gap-2 text-sm tabular-nums">
              <span className="min-w-0">Advance Collected</span>
              <span className="shrink-0">-{formatCurrency(advanceNum, currencySymbol)}</span>
            </div>
          )}

          <div className="border-edge-strong text-danger flex items-center justify-between gap-2 border-b pb-2.5 text-sm font-bold tabular-nums">
            <span className="min-w-0">Balance Rent Pending</span>
            <span className="shrink-0">{formatCurrency(balanceDue, currencySymbol)}</span>
          </div>

          <div className="text-ink-subtle flex items-center justify-between gap-2 pt-0.5 text-sm tabular-nums">
            <div className="flex min-w-0 items-center gap-1">
              <span>Refundable Security Deposit</span>
              <Info className="text-ink-subtle h-3.5 w-3.5 shrink-0" />
            </div>
            <span className="shrink-0">{formatCurrency(depositNum, currencySymbol)}</span>
          </div>

          <div className="border-edge-strong mt-2 flex items-end justify-between gap-2 border-t border-dashed pt-2.5">
            <div className="flex min-w-0 flex-col">
              <span className="text-ink text-sm font-semibold">Total Paying Now</span>
              <span className="text-ink-subtle text-[10px]">Advance + Security Deposit</span>
            </div>
            <span className="text-brand shrink-0 text-2xl font-bold tabular-nums">
              {formatCurrency(payingNow, currencySymbol)}
            </span>
          </div>

          <div className="hidden space-y-2.5 pt-3 lg:block">
            <Button
              type="button"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              icon={<CheckCircle className="h-5 w-5" />}
              onClick={() => onConfirmBooking(false)}
              className="w-full"
            >
              {isEditingDraft ? 'Confirm Draft Booking' : 'Confirm Booking'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isSubmitting}
              onClick={() => onConfirmBooking(true)}
              className="w-full"
            >
              {isEditingDraft ? 'Update Draft' : 'Save as Draft'}
            </Button>
          </div>

          <div className="pt-2 sm:hidden">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isSubmitting}
              onClick={() => onConfirmBooking(true)}
              className="w-full"
            >
              {isEditingDraft ? 'Update Draft' : 'Save as Draft'}
            </Button>
          </div>
        </section>
      </div>

      <div className="lg:col-span-12">
        <WizardActionBar
          showMobilePortal={showMobilePortal}
          desktopVisibilityClass="sm:flex lg:hidden"
          desktopSummary={
            <>
              <p className="text-ink-muted text-[11px] font-bold tracking-wider uppercase">
                Paying Now
              </p>
              <p className="text-brand text-xl font-bold tabular-nums">
                {formatCurrency(payingNow, currencySymbol)}
              </p>
            </>
          }
          desktopActions={
            <>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                disabled={isSubmitting}
                onClick={() => onConfirmBooking(true)}
              >
                {isEditingDraft ? 'Update Draft' : 'Save Draft'}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                loading={isSubmitting}
                icon={<CheckCircle className="h-5 w-5" />}
                onClick={() => onConfirmBooking(false)}
              >
                {isEditingDraft ? 'Confirm Draft' : 'Confirm Booking'}
              </Button>
            </>
          }
          mobileSummary={
            <>
              <p className="text-ink-muted text-[10px] font-bold tracking-wider uppercase">
                Paying Now
              </p>
              <p className="text-brand truncate text-base font-bold tabular-nums">
                {formatCurrency(payingNow, currencySymbol)}
              </p>
            </>
          }
          mobileActions={
            <Button
              type="button"
              variant="primary"
              size="md"
              loading={isSubmitting}
              icon={<CheckCircle className="h-4 w-4" />}
              onClick={() => onConfirmBooking(false)}
            >
              {isEditingDraft ? 'Confirm Draft' : 'Confirm Booking'}
            </Button>
          }
        />
      </div>
    </div>
  );
}

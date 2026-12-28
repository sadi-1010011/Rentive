import { ArrowRight, Calendar as CalendarIcon, Clock, Store, Truck } from 'lucide-react';
import { Button, Input, SelectInput, Textarea } from '@/components/ui';
import { DELIVERY_FEE, SECURITY_DEPOSIT } from '@/constants';
import { INDIAN_STATES } from '@/lib/domain';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { DeliveryType, DiscountType, PaymentMethod } from '@/types';
import { WizardActionBar } from './WizardActionBar';

interface DetailsStepProps {
  startDate: string;
  endDate: string;
  pickupDisplay?: string;
  returnDisplay?: string;
  durationLabel?: string;
  durationDays: number;
  deliveryType: DeliveryType;
  advanceCollected: string;
  depositCollected: string;
  paymentMethod: PaymentMethod;
  discountType: DiscountType;
  discountValue: string;
  specialInstructions: string;
  netTotal: number;
  balanceDue: number;
  currencySymbol: string;
  currencyCode?: string;
  showMobilePortal: boolean;
  isBackdated?: boolean;
  alreadyHandedOver?: boolean;
  actualHandoverAt?: string;
  placeOfSupply?: string;
  taxEnabled?: boolean;
  shopStateConfigured?: boolean;
  onPlaceOfSupplyChange?: (val: string) => void;
  onAlreadyHandedOverChange?: (val: boolean) => void;
  onActualHandoverAtChange?: (val: string) => void;
  onOpenCalendarPicker: () => void;
  onDeliveryTypeChange: (type: DeliveryType) => void;
  onAdvanceChange: (val: string) => void;
  onDepositChange: (val: string) => void;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onDiscountTypeChange: (type: DiscountType) => void;
  onDiscountValueChange: (val: string) => void;
  onInstructionsChange: (val: string) => void;
  onContinue: () => void;
}

// Uses shared formatCurrency from @/lib/utils (no duplicate formatter).

export function DetailsStep({
  startDate,
  endDate,
  pickupDisplay,
  returnDisplay,
  durationLabel,
  durationDays,
  deliveryType,
  advanceCollected,
  depositCollected,
  paymentMethod,
  discountType,
  discountValue,
  specialInstructions,
  netTotal,
  balanceDue,
  currencySymbol,
  currencyCode: _currencyCode = 'INR',
  showMobilePortal,
  isBackdated = false,
  alreadyHandedOver = false,
  actualHandoverAt = '',
  placeOfSupply = '',
  taxEnabled = false,
  shopStateConfigured = false,
  onPlaceOfSupplyChange,
  onAlreadyHandedOverChange,
  onActualHandoverAtChange,
  onOpenCalendarPicker,
  onDeliveryTypeChange,
  onAdvanceChange,
  onDepositChange,
  onPaymentMethodChange,
  onDiscountTypeChange,
  onDiscountValueChange,
  onInstructionsChange,
  onContinue,
}: DetailsStepProps) {
  const advanceNum = parseFloat(advanceCollected) || 0;
  const depositNum = parseFloat(depositCollected) || 0;
  const isPaymentMethodDisabled = advanceNum === 0 && depositNum === 0;
  void _currencyCode;

  return (
    <div className="animate-fadeIn space-y-4">
      <button
        type="button"
        onClick={onOpenCalendarPicker}
        className="bg-surface border-edge hover:border-brand flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left shadow-sm transition-colors md:p-4"
      >
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4">
          <div className="min-w-0">
            <span className="text-ink-subtle block text-[10px] font-bold tracking-wider uppercase">
              Pickup
            </span>
            <span className="text-ink mt-0.5 flex items-center gap-1.5 text-sm font-bold tabular-nums">
              <CalendarIcon className="text-brand h-4 w-4 shrink-0" />
              <span className="truncate">{pickupDisplay || startDate}</span>
            </span>
          </div>
          <div className="sm:border-edge min-w-0 sm:border-l sm:pl-4">
            <span className="text-ink-subtle block text-[10px] font-bold tracking-wider uppercase">
              Return
            </span>
            <span className="text-ink mt-0.5 flex items-center gap-1.5 text-sm font-bold tabular-nums">
              <CalendarIcon className="text-brand h-4 w-4 shrink-0" />
              <span className="truncate">{returnDisplay || endDate}</span>
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="bg-brand-tint text-brand rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums">
            {durationLabel || `${durationDays} Day${durationDays !== 1 ? 's' : ''}`}
          </span>
          <span className="text-brand text-xs font-bold">Change</span>
        </div>
      </button>

      {isBackdated && (
        <section className="border-warning-border bg-warning-tint space-y-3 rounded-2xl border p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-ink flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase">
                <Clock className="text-brand h-3.5 w-3.5" />
                Backdated Walk-in Booking
              </h2>
              <p className="text-ink-secondary mt-0.5 text-xs">
                Start date ({startDate}) is in the past. Record the actual handover time if the
                customer already took the item.
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <input
              type="checkbox"
              checked={alreadyHandedOver}
              onChange={(e) => onAlreadyHandedOverChange?.(e.target.checked)}
              className="accent-brand h-4 w-4 rounded"
            />
            <span className="text-ink">
              Already handed over (mark{' '}
              {deliveryType === 'Delivery' ? 'Out for Delivery' : 'Active'})
            </span>
          </label>

          {alreadyHandedOver && (
            <div className="space-y-1.5">
              <label
                htmlFor="backdated-actual-handover"
                className="text-ink-muted ml-0.5 block text-[11px] font-bold tracking-wider uppercase"
              >
                Actual Handover Date &amp; Time
              </label>
              <input
                id="backdated-actual-handover"
                type="datetime-local"
                value={actualHandoverAt}
                onChange={(e) => onActualHandoverAtChange?.(e.target.value)}
                className="bg-surface-field border-edge-strong text-ink focus:ring-focus focus:border-brand w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium focus:ring-2 focus:outline-none sm:max-w-xs"
              />
              {actualHandoverAt && !isNaN(new Date(actualHandoverAt).getTime()) && (
                <p className="text-ink-muted ml-0.5 text-[11px]">
                  Selected: <strong className="text-ink">{formatDateTime(actualHandoverAt)}</strong>
                </p>
              )}
            </div>
          )}
        </section>
      )}

      <section className="space-y-2.5">
        <h2 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
          Fulfillment Method
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="cursor-pointer">
            <input
              type="radio"
              name="delivery_type"
              checked={deliveryType === 'Delivery'}
              onChange={() => onDeliveryTypeChange('Delivery')}
              className="sr-only"
            />
            <div
              className={`flex items-center justify-center gap-2.5 rounded-2xl border-2 p-3.5 transition-all md:h-28 md:flex-col md:gap-1.5 md:p-4 ${
                deliveryType === 'Delivery'
                  ? 'border-brand bg-brand-tint shadow-sm'
                  : 'border-edge bg-surface hover:border-edge-strong'
              }`}
            >
              <Truck className="text-brand h-6 w-6 shrink-0 md:h-7 md:w-7" />
              <div className="text-left md:text-center">
                <span className="text-ink block text-sm font-bold">Delivery</span>
                <span className="text-ink-subtle block text-[11px] tabular-nums">
                  +{formatCurrency(DELIVERY_FEE, currencySymbol)}
                </span>
              </div>
            </div>
          </label>

          <label className="cursor-pointer">
            <input
              type="radio"
              name="delivery_type"
              checked={deliveryType === 'Pickup'}
              onChange={() => onDeliveryTypeChange('Pickup')}
              className="sr-only"
            />
            <div
              className={`flex items-center justify-center gap-2.5 rounded-2xl border-2 p-3.5 transition-all md:h-28 md:flex-col md:gap-1.5 md:p-4 ${
                deliveryType === 'Pickup'
                  ? 'border-brand bg-brand-tint shadow-sm'
                  : 'border-edge bg-surface hover:border-edge-strong'
              }`}
            >
              <Store className="text-ink-subtle h-6 w-6 shrink-0 md:h-7 md:w-7" />
              <div className="text-left md:text-center">
                <span className="text-ink block text-sm font-bold">Pickup</span>
                <span className="text-brand block text-[11px] font-semibold">Free</span>
              </div>
            </div>
          </label>
        </div>
      </section>

      <section className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-sm md:p-5">
        <h2 className="text-ink-subtle border-edge border-b pb-2 text-xs font-bold tracking-widest uppercase">
          Payment &amp; Discount
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={`Advance Collected (${currencySymbol})`}
            type="number"
            min="0"
            step="any"
            value={advanceCollected}
            onChange={(e) => onAdvanceChange(e.target.value)}
            placeholder="0.00"
            inputClassName="tabular-nums"
          />
          <Input
            label={`Security Deposit (${currencySymbol})`}
            type="number"
            min="0"
            step="any"
            value={depositCollected}
            onChange={(e) => onDepositChange(e.target.value)}
            placeholder={String(SECURITY_DEPOSIT)}
            inputClassName="tabular-nums"
          />
        </div>

        <div className="border-edge space-y-2 border-t pt-3">
          <span className="text-ink-muted ml-0.5 block text-[11px] font-bold tracking-wider uppercase">
            Payment Method
          </span>
          <div className="grid grid-cols-4 gap-2">
            {(['Cash', 'UPI', 'Card', 'Bank'] as const).map((method) => (
              <button
                key={method}
                type="button"
                disabled={isPaymentMethodDisabled}
                onClick={() => onPaymentMethodChange(method)}
                className={`h-10 cursor-pointer rounded-xl border text-xs font-bold transition-all ${
                  isPaymentMethodDisabled
                    ? 'bg-surface-muted border-edge text-ink-muted cursor-not-allowed'
                    : paymentMethod === method
                      ? 'bg-brand text-brand-contrast border-brand shadow-sm'
                      : 'bg-surface border-edge-strong text-ink hover:border-brand'
                }`}
              >
                {method}
              </button>
            ))}
          </div>
          {isPaymentMethodDisabled && (
            <p className="text-ink-muted text-[11px]">
              Enter an advance or security deposit to select a payment method.
            </p>
          )}
        </div>

        <div className="border-edge space-y-2 border-t pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-ink-muted ml-0.5 text-[11px] font-bold tracking-wider uppercase">
              Apply Discount
            </span>
            <div className="bg-surface-muted flex rounded-lg p-1">
              <button
                type="button"
                onClick={() => onDiscountTypeChange('Rupees')}
                className={`cursor-pointer rounded-md px-3 py-1 text-xs font-bold transition-all ${
                  discountType === 'Rupees' ? 'bg-surface text-brand shadow-sm' : 'text-ink-subtle'
                }`}
              >
                {currencySymbol}
              </button>
              <button
                type="button"
                onClick={() => onDiscountTypeChange('Percentage')}
                className={`cursor-pointer rounded-md px-3 py-1 text-xs font-bold transition-all ${
                  discountType === 'Percentage'
                    ? 'bg-surface text-brand shadow-sm'
                    : 'text-ink-subtle'
                }`}
              >
                %
              </button>
            </div>
          </div>
          <Input
            label={
              discountType === 'Percentage'
                ? 'Discount Percentage (%)'
                : `Discount Amount (${currencySymbol})`
            }
            type="number"
            min="0"
            max={discountType === 'Percentage' ? 100 : undefined}
            step="any"
            value={discountValue}
            onChange={(e) => onDiscountValueChange(e.target.value)}
            placeholder={discountType === 'Percentage' ? 'e.g. 10' : 'e.g. 50'}
            inputClassName="tabular-nums"
          />
        </div>
      </section>

      <section className="bg-surface border-edge rounded-2xl border p-4 shadow-sm md:p-5">
        <div className="space-y-4">
          {taxEnabled && (
            <div className="space-y-1.5">
              <SelectInput
                label="Place of Supply (GST State)"
                value={placeOfSupply}
                onChange={(e) => onPlaceOfSupplyChange?.(e.target.value)}
                options={[
                  { value: '', label: 'Same as shop / Not set' },
                  ...INDIAN_STATES.map((s) => ({
                    value: s.name,
                    label: `${s.name} (${s.code})`,
                  })),
                ]}
              />
              {!shopStateConfigured && (
                <p className="text-ink-muted text-[11px]">
                  Set Shop State in Settings → Billing &amp; Tax to split GST into
                  CGST + SGST or IGST.
                </p>
              )}
            </div>
          )}
          <Textarea
            label="Further Instructions"
            rows={3}
            value={specialInstructions}
            onChange={(e) => onInstructionsChange(e.target.value)}
            placeholder="Add any special notes or instructions for this booking..."
          />
        </div>
      </section>

      <WizardActionBar
        showMobilePortal={showMobilePortal}
        desktopSummary={
          <>
            <p className="text-ink-muted text-xs font-semibold">
              Total Est.
              {advanceNum > 0 ? ` · Balance ${formatCurrency(balanceDue, currencySymbol)}` : ''}
            </p>
            <p className="text-ink text-xl font-bold tabular-nums">
              {formatCurrency(netTotal, currencySymbol)}
            </p>
          </>
        }
        desktopActions={
          <Button type="button" variant="primary" size="lg" onClick={onContinue}>
            Review Booking <ArrowRight className="h-4 w-4" />
          </Button>
        }
        mobileSummary={
          <>
            <p className="text-ink-muted text-[10px] font-bold tracking-wider uppercase">
              Est. Total
            </p>
            <p className="text-ink truncate text-base font-bold tabular-nums">
              {formatCurrency(netTotal, currencySymbol)}
            </p>
          </>
        }
        mobileActions={
          <Button type="button" variant="primary" size="md" onClick={onContinue}>
            Review <ArrowRight className="h-4 w-4" />
          </Button>
        }
      />
    </div>
  );
}

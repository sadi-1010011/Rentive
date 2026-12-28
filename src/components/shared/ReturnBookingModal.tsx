import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import { getBookingLedger } from '@/api/mappers';
import { Button, Modal } from '@/components/ui';
import {
  calculateLateFee,
  formatDateTimeLocalInput,
  getBookingDailyRateSum,
  getScheduledReturnAt,
} from '@/lib/domain/lateFee';
import { formatShopDateTime } from '@/lib/domain/bookingTime';
import type { Booking } from '@/types';
import type { ReturnBookingPayload } from '@/types/api';

interface ReturnBookingModalProps {
  booking: Booking | null;
  currencySymbol: string;
  onClose: () => void;
  onConfirm: (payload: ReturnBookingPayload) => void;
  isPending?: boolean;
}

function formatScheduledLabel(date: Date): string {
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function ReturnBookingModal({
  booking,
  currencySymbol,
  onClose,
  onConfirm,
  isPending = false,
}: ReturnBookingModalProps) {
  const [returnTimeInput, setReturnTimeInput] = useState(() =>
    formatDateTimeLocalInput(new Date()),
  );
  const [feeInput, setFeeInput] = useState('');
  const [isFeeEdited, setIsFeeEdited] = useState(false);
  const [waiveFee, setWaiveFee] = useState(false);
  const [waiveReason, setWaiveReason] = useState('');
  const [error, setError] = useState('');

  const dailyRateSum = useMemo(
    () => (booking ? getBookingDailyRateSum(booking) : 0),
    [booking],
  );

  const scheduledReturnAt = useMemo(
    () =>
      booking
        ? getScheduledReturnAt(booking.returnAt || booking.rawEndDate || booking.endDate)
        : new Date(NaN),
    [booking],
  );

  const parsedReturnAt = useMemo(() => {
    const d = new Date(returnTimeInput);
    return isNaN(d.getTime()) ? new Date(NaN) : d;
  }, [returnTimeInput]);

  const calculation = useMemo(() => {
    if (!booking) return null;
    return calculateLateFee({
      scheduledEndDate: booking.returnAt || booking.rawEndDate || booking.endDate,
      actualReturnAt: parsedReturnAt,
      dailyRateSum,
      currencySymbol,
    });
  }, [booking, parsedReturnAt, dailyRateSum, currencySymbol]);

  useEffect(() => {
    if (!booking) return;
    const nowInput = formatDateTimeLocalInput(new Date());
    setReturnTimeInput(nowInput);
    setIsFeeEdited(false);
    setWaiveFee(false);
    setWaiveReason('');
    setError('');
    const initialCalc = calculateLateFee({
      scheduledEndDate: booking.returnAt || booking.rawEndDate || booking.endDate,
      actualReturnAt: new Date(nowInput),
      dailyRateSum: getBookingDailyRateSum(booking),
      currencySymbol,
    });
    setFeeInput(initialCalc.isLate ? String(initialCalc.calculatedFee) : '');
  }, [booking, currencySymbol]);

  // Keep pre-filled fee synced with calculated fee when user adjusts return time (unless edited manually)
  useEffect(() => {
    if (!calculation || isFeeEdited) return;
    setFeeInput(calculation.isLate ? String(calculation.calculatedFee) : '');
  }, [calculation, isFeeEdited]);

  const ledger = booking ? getBookingLedger(booking) : null;
  const parsedFeeAmount = Number(feeInput);
  const effectiveLateFee =
    calculation?.isLate && !waiveFee && Number.isFinite(parsedFeeAmount) && parsedFeeAmount > 0
      ? Math.round(parsedFeeAmount * 100) / 100
      : 0;
  const projectedBalanceDue = (ledger?.amountDue ?? 0) + effectiveLateFee;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !calculation) return;

    if (!returnTimeInput || isNaN(parsedReturnAt.getTime())) {
      setError('Please enter a valid actual return date and time.');
      return;
    }

    if (calculation.isLate && !waiveFee) {
      if (feeInput !== '' && (!Number.isFinite(parsedFeeAmount) || parsedFeeAmount < 0)) {
        setError('Late fee must be 0 or a positive amount.');
        return;
      }
    }

    setError('');
    const payload: ReturnBookingPayload = {
      actual_return_at: parsedReturnAt.toISOString(),
      calculated_late_fee: calculation.isLate ? calculation.calculatedFee : 0,
    };

    if (calculation.isLate) {
      if (waiveFee) {
        payload.late_fee_waived = true;
        payload.late_fee_amount = 0;
        if (waiveReason.trim()) payload.waive_reason = waiveReason.trim();
      } else if (effectiveLateFee > 0) {
        payload.late_fee_amount = effectiveLateFee;
        if (isFeeEdited && effectiveLateFee !== calculation.calculatedFee) {
          payload.late_fee_adjusted = true;
        }
        payload.late_fee_note = isFeeEdited
          ? `Late return fee (adjusted; calculated ${currencySymbol}${calculation.calculatedFee}): ${calculation.explanation}`
          : `Late return fee: ${calculation.explanation}`;
      }
    }

    onConfirm(payload);
  };

  return (
    <Modal
      isOpen={Boolean(booking)}
      onClose={onClose}
      title="Return Booking"
      subtitle={booking ? `${booking.customerName} · ${booking.assetName}` : undefined}
      size="md"
    >
      {booking && calculation && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-surface-field border-edge grid grid-cols-1 gap-3 rounded-xl border p-3.5 text-xs sm:grid-cols-2">
            <div>
              <span className="text-ink-muted block text-[10px] font-bold tracking-wider uppercase">
                Scheduled Return
              </span>
              <span className="text-ink mt-0.5 block font-bold tabular-nums">
                {booking.bookingTimezone
                  ? formatShopDateTime(scheduledReturnAt, booking.bookingTimezone)
                  : formatScheduledLabel(scheduledReturnAt)}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block text-[10px] font-bold tracking-wider uppercase">
                Daily Rate Sum
              </span>
              <span className="text-ink mt-0.5 block font-bold tabular-nums">
                {currencySymbol}
                {dailyRateSum.toLocaleString('en-IN')}/day
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="actual-return-time"
              className="text-ink-muted ml-0.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase"
            >
              <Clock className="h-3.5 w-3.5" />
              Actual Return Date &amp; Time
            </label>
            <input
              id="actual-return-time"
              type="datetime-local"
              value={returnTimeInput}
              onChange={(e) => {
                setReturnTimeInput(e.target.value);
                if (error) setError('');
              }}
              className="bg-surface-field border-edge-strong text-ink focus:ring-focus focus:border-brand focus:bg-surface w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium focus:ring-2 focus:outline-none"
            />
            {returnTimeInput && !isNaN(new Date(returnTimeInput).getTime()) && (
              <p className="text-ink-muted ml-0.5 text-[11px]">
                Selected:{' '}
                <strong className="text-ink">
                  {formatShopDateTime(new Date(returnTimeInput), booking.bookingTimezone)}
                </strong>
              </p>
            )}
          </div>

          {!calculation.isLate ? (
            <div className="border-success-border bg-success-tint text-success flex items-start gap-2.5 rounded-xl border p-3.5 text-xs">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="font-semibold">{calculation.explanation}</p>
            </div>
          ) : (
            <div className="border-warning-border bg-warning-tint space-y-3 rounded-xl border p-3.5">
              <div className="text-warning flex items-start gap-2 text-xs">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-bold">Late Return — {calculation.overdueLabel} overdue</p>
                  <p className="mt-0.5 tabular-nums">{calculation.explanation}</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="late-fee-amount"
                    className="text-ink text-[11px] font-bold tracking-wider uppercase"
                  >
                    Late Fee ({currencySymbol})
                  </label>
                  {isFeeEdited && !waiveFee && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsFeeEdited(false);
                        setFeeInput(String(calculation.calculatedFee));
                      }}
                      className="text-brand-text inline-flex min-h-8 cursor-pointer items-center gap-1 py-1 text-[11px] font-bold hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset ({currencySymbol}
                      {calculation.calculatedFee.toLocaleString('en-IN')})
                    </button>
                  )}
                </div>
                <input
                  id="late-fee-amount"
                  type="number"
                  min="0"
                  step="any"
                  disabled={waiveFee}
                  value={waiveFee ? '0' : feeInput}
                  onChange={(e) => {
                    setFeeInput(e.target.value);
                    setIsFeeEdited(true);
                    if (error) setError('');
                  }}
                  className="bg-surface-field border-edge-strong text-ink focus:ring-focus focus:border-brand w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold tabular-nums focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                />
                {waiveFee && (
                  <p className="text-ink-secondary text-[11px]">
                    Late fee waived — no ledger charge row will be posted.
                  </p>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={waiveFee}
                  onChange={(e) => {
                    setWaiveFee(e.target.checked);
                    if (error) setError('');
                  }}
                  className="accent-brand h-4 w-4 rounded"
                />
                <span className="text-ink">Waive late fee</span>
              </label>

              {waiveFee && (
                <div className="space-y-1">
                  <label
                    htmlFor="waive-reason"
                    className="text-ink-muted block text-[11px] font-bold tracking-wider uppercase"
                  >
                    Waiver Reason (Optional)
                  </label>
                  <input
                    id="waive-reason"
                    type="text"
                    placeholder="e.g. Goodwill waiver for repeat customer"
                    value={waiveReason}
                    onChange={(e) => setWaiveReason(e.target.value)}
                    className="bg-surface-field border-edge-strong text-ink focus:ring-focus focus:border-brand w-full rounded-xl border px-3 py-2 text-xs focus:ring-2 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {ledger && (
            <div className="bg-surface-field border-edge space-y-1.5 rounded-xl border p-3.5 text-xs">
              <div className="text-ink-secondary flex items-center justify-between">
                <span>Current Balance Due</span>
                <span className="tabular-nums">
                  {currencySymbol}
                  {ledger.amountDue.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              {effectiveLateFee > 0 && (
                <div className="text-danger flex items-center justify-between font-semibold">
                  <span>Late Fee to Add</span>
                  <span className="tabular-nums">
                    +{currencySymbol}
                    {effectiveLateFee.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}
              <div className="border-edge text-ink flex items-center justify-between border-t pt-1.5 font-bold">
                <span>Projected Balance Due</span>
                <span className="tabular-nums">
                  {currencySymbol}
                  {projectedBalanceDue.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              {(ledger.depositBalance > 0 || ledger.depositHeld > 0) && (
                <div className="text-brand flex items-center justify-between">
                  <span>Deposit Refundable</span>
                  <span className="font-semibold tabular-nums">
                    {currencySymbol}
                    {ledger.depositBalance.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-danger text-xs font-semibold">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isPending}
              className="bg-success text-success-contrast hover:bg-success/90 border-transparent"
            >
              {effectiveLateFee > 0
                ? `Confirm Return (+${currencySymbol}${effectiveLateFee.toLocaleString('en-IN')})`
                : 'Confirm Return'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

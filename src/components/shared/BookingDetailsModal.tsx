import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Download,
  Link2,
  Loader2,
  MessageCircle,
  Phone,
  Shield,
  Store,
  Truck,
} from 'lucide-react';
import { bookingsApi } from '@/api';
import { getBookingLedger } from '@/api/mappers';
import { Button, Modal, StatusBadge } from '@/components/ui';
import { DELIVERY_FEE, INSURANCE_RATES, getPublicInvoiceRoute } from '@/constants';
import { queryKeys, scopeQueryKey, useWorkspaceScope } from '@/hooks/queries/queryKeys';
import { toast } from '@/hooks/useToast';
import { computeGstSplit, getBookingAssetIssue, resolveSnapshotShopState } from '@/lib/domain';
import { formatCurrency, getInclusiveRentalDays, isBookingFuture } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import type { Booking } from '@/types';
import { BookingExtendPanel } from './BookingExtendPanel';
import { BookingPaymentsLedger } from './BookingPaymentsLedger';

interface BookingDetailsModalProps {
  booking: Booking | null;
  currencySymbol: string;
  onClose: () => void;
  isUpdating?: boolean;
  onRecordPayment?: (booking: Booking, amount: number) => void;
  onRequestCancel?: () => void;
  onEditDraft?: (e: React.MouseEvent, booking: Booking) => void;
  onConfirmDraft?: (e: React.MouseEvent, booking: Booking) => void;
  onHandover?: (e: React.MouseEvent, booking: Booking) => void;
  onMarkReturned?: (e: React.MouseEvent, booking: Booking) => void;
  onDownloadInvoice?: (booking: Booking) => void;
}

export function BookingDetailsModal({
  booking,
  currencySymbol,
  onClose,
  isUpdating = false,
  onRecordPayment: _onRecordPayment,
  onRequestCancel,
  onEditDraft,
  onConfirmDraft,
  onHandover,
  onMarkReturned,
  onDownloadInvoice,
}: BookingDetailsModalProps) {
  void _onRecordPayment;
  const scope = useWorkspaceScope();
  const userBilling = useAppStore((s) => s.user?.billing);
  const [sharingLink, setSharingLink] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [reversalBalanceWarning, setReversalBalanceWarning] = useState<number | null>(null);

  // Shares the exact same React Query cache entry as BookingPaymentsLedger (single request)
  const paymentsQuery = useQuery({
    queryKey: scopeQueryKey(queryKeys.bookingPayments(booking?.id), scope),
    queryFn: () => bookingsApi.listPayments(booking!.id),
    enabled: Boolean(booking?.id),
  });

  const ledgerSummary = booking
    ? (paymentsQuery.data?.summary ?? getBookingLedger(booking))
    : null;

  const handleClose = () => {
    setCopiedLink(false);
    setShareUrl(null);
    setReversalBalanceWarning(null);
    onClose();
  };

  const handleCopyInvoiceLink = async () => {
    if (!booking || sharingLink) return;
    setSharingLink(true);
    try {
      const token = await bookingsApi.ensureShareToken(booking.id);
      const url = `${window.location.origin}${getPublicInvoiceRoute(token)}`;
      setShareUrl(url);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopiedLink(true);
      toast.success('Live invoice link copied to clipboard!');
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      toast.error('Could not generate invoice link. Please try again.');
    } finally {
      setSharingLink(false);
    }
  };

  const resolvedDeliveryFee = userBilling?.defaultDeliveryFee ?? DELIVERY_FEE;

  const insuranceCost = booking
    ? (() => {
        const days = getInclusiveRentalDays(
          booking.rawStartDate || booking.startDate,
          booking.rawEndDate || booking.endDate,
        );
        const count = booking.rentedAssets?.length || 1;
        const rate =
          booking.insuranceType === 'Premium'
            ? (userBilling?.insurancePremiumRate ?? INSURANCE_RATES.Premium)
            : booking.insuranceType === 'Basic'
              ? (userBilling?.insuranceBasicRate ?? INSURANCE_RATES.Basic)
              : 0;
        return rate * days * count;
      })()
    : 0;

  const hasBookingActions = Boolean(
    onRequestCancel ||
    onEditDraft ||
    onConfirmDraft ||
    onHandover ||
    onMarkReturned ||
    onDownloadInvoice,
  );

  const assetIssue =
    booking && booking.status !== 'Completed' && booking.status !== 'Cancelled'
      ? getBookingAssetIssue(booking)
      : null;

  const isEarlyHandover = booking ? isBookingFuture(booking.rawStartDate) : false;

  const footer = booking ? (
    hasBookingActions ? (
      <div className="w-full space-y-2">
        {assetIssue &&
          ['Ready for Pickup', 'Upcoming', 'Active', 'Out for Delivery'].includes(
            booking.status,
          ) && (
            <p
              id="booking-details-action-reason"
              className="text-warning text-xs font-medium"
            >
              Action disabled: {assetIssue.message}
            </p>
          )}
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-2.5">
          {onRequestCancel &&
            ['Draft', 'Upcoming', 'Ready for Pickup', 'Overdue Payment'].includes(
              booking.status,
            ) && (
              <button
                type="button"
                onClick={onRequestCancel}
                className="text-danger hover:bg-danger-tint order-last w-full cursor-pointer rounded-lg px-4 py-2.5 text-center text-xs font-bold transition-colors sm:order-first sm:w-auto"
              >
                Cancel Booking
              </button>
            )}

          <div className="hidden sm:block sm:flex-1" />

          {booking.status === 'Draft' && (
            <>
              {onEditDraft && (
                <Button
                  variant="secondary"
                  className="w-full sm:w-auto"
                  onClick={(e) => onEditDraft(e, booking)}
                >
                  Edit Draft
                </Button>
              )}
              {onConfirmDraft && (
                <Button
                  variant="primary"
                  className="w-full sm:w-auto"
                  disabled={isUpdating}
                  onClick={(e) => onConfirmDraft(e, booking)}
                >
                  Confirm
                </Button>
              )}
            </>
          )}

          {(booking.status === 'Ready for Pickup' || booking.status === 'Upcoming') &&
            onHandover && (
              <Button
                variant="primary"
                className="w-full sm:w-auto"
                disabled={isUpdating || Boolean(assetIssue)}
                aria-describedby={assetIssue ? 'booking-details-action-reason' : undefined}
                onClick={(e) => onHandover(e, booking)}
              >
                {isEarlyHandover ? 'Hand Over Early' : 'Handover'}
              </Button>
            )}

          {(booking.status === 'Active' || booking.status === 'Out for Delivery') &&
            onMarkReturned && (
              <Button
                variant="primary"
                className="bg-success text-success-contrast hover:bg-success/90 w-full border-transparent sm:w-auto"
                disabled={isUpdating || Boolean(assetIssue)}
                aria-describedby={assetIssue ? 'booking-details-action-reason' : undefined}
                onClick={(e) => onMarkReturned(e, booking)}
              >
                Mark Returned
              </Button>
            )}

          {onDownloadInvoice && (
            <Button
              variant="secondary"
              className="w-full sm:w-auto"
              icon={<Download className="h-4 w-4" />}
              onClick={() =>
                onDownloadInvoice({
                  ...booking,
                  ledger: ledgerSummary ?? booking.ledger,
                })
              }
            >
              Invoice
            </Button>
          )}

          <Button
            variant="secondary"
            className="w-full sm:w-auto"
            disabled={sharingLink}
            icon={
              sharingLink ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : copiedLink ? (
                <Check className="text-success h-4 w-4" />
              ) : (
                <Link2 className="h-4 w-4" />
              )
            }
            onClick={() => {
              void handleCopyInvoiceLink();
            }}
          >
            {copiedLink ? 'Copied' : 'Share Link'}
          </Button>

          <Button variant="secondary" className="hidden sm:inline-flex" onClick={handleClose}>
            Close
          </Button>
        </div>
      </div>
    ) : (
      <Button variant="secondary" onClick={handleClose}>
        Close
      </Button>
    )
  ) : undefined;

  return (
    <Modal
      isOpen={Boolean(booking)}
      onClose={handleClose}
      title="Booking Details"
      subtitle={booking?.id}
      size="lg"
      footer={footer}
    >
      {booking && (
        <div className="space-y-5 sm:space-y-6">
          {/* Customer Info */}
          <div className="bg-surface-field border-edge flex flex-wrap items-center gap-3 rounded-2xl border p-3 sm:gap-4 sm:p-4">
            {booking.customerAvatar ? (
              <img
                src={booking.customerAvatar}
                alt={booking.customerName}
                className="h-10 w-10 rounded-full object-cover shadow-sm sm:h-12 sm:w-12"
              />
            ) : (
              <div className="bg-edge-strong flex h-10 w-10 items-center justify-center rounded-full text-base font-bold text-white sm:h-12 sm:w-12 sm:text-lg">
                {booking.customerName.charAt(0)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h4 className="text-ink truncate font-bold">{booking.customerName}</h4>
              <p className="text-ink-subtle truncate text-xs">{booking.customerEmail}</p>
            </div>
            <div className="flex items-center gap-1.5">
              {booking.customerPhone && (
                <>
                  <a
                    href={`tel:${booking.customerPhone.replace(/[^\d+]/g, '')}`}
                    className="border-edge bg-surface text-ink-secondary hover:text-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors sm:h-8 sm:w-8"
                    title={`Call ${booking.customerName}`}
                    aria-label={`Call ${booking.customerName}`}
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={`https://wa.me/${booking.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                      shareUrl
                        ? `Hi ${booking.customerName}, regarding your ${booking.assetName} booking (${booking.startDate} - ${booking.endDate}). View your invoice here: ${shareUrl}`
                        : `Hi ${booking.customerName}, regarding your ${booking.assetName} booking (${booking.startDate} - ${booking.endDate}).`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border-success-border bg-success-tint text-success hover:bg-success-tint/70 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors sm:h-8 sm:w-8"
                    title={`WhatsApp ${booking.customerName}`}
                    aria-label={`WhatsApp ${booking.customerName}`}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </a>
                </>
              )}
              <StatusBadge status={booking.status} type="booking" />
            </div>
          </div>

          {assetIssue && (
            <div
              role="alert"
              className="border-warning-border bg-warning-tint text-warning flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-semibold"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{assetIssue.message}</span>
            </div>
          )}

          {booking.status === 'Cancelled' && booking.cancellationReason && (
            <div className="border-danger-border bg-danger-tint rounded-xl border p-4">
              <p className="text-danger mb-1 block text-[10px] font-bold tracking-widest uppercase">
                Cancellation Reason
              </p>
              <p className="text-ink text-sm font-medium">{booking.cancellationReason}</p>
            </div>
          )}

          {/* Asset & Dates */}
          <div className="space-y-4">
            <div>
              <p className="dark:text-ink-muted mb-2 block text-xs font-bold tracking-widest text-gray-400 uppercase">
                {booking.rentedAssets && booking.rentedAssets.length > 1
                  ? 'Assets Reserved'
                  : 'Asset Reserved'}
              </p>
              {booking.rentedAssets && booking.rentedAssets.length > 0 ? (
                <div className="space-y-1.5">
                  {booking.rentedAssets.map((asset, idx) => (
                    <div
                      key={asset.id || `${asset.name}-${idx}`}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <div className="min-w-0">
                        <span className="text-ink block truncate font-semibold">{asset.name}</span>
                        {asset.sku && (
                          <span className="text-ink-muted block font-mono text-[11px]">
                            {asset.sku}
                          </span>
                        )}
                      </div>
                      <span className="text-ink-subtle shrink-0 text-xs tabular-nums">
                        {formatCurrency(asset.rate, currencySymbol)}/day
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-ink font-semibold">{booking.assetName}</p>
              )}
            </div>

            <div className="bg-brand-tint border-brand/25 grid grid-cols-2 gap-3 rounded-xl border p-4 sm:gap-4">
              <div className="min-w-0">
                <p className="text-brand mb-1 block text-[10px] font-bold tracking-widest uppercase">
                  Start Date
                </p>
                <div className="text-ink flex items-center gap-1.5 text-sm font-bold">
                  <CalendarDays className="text-brand h-4 w-4 shrink-0" /> {booking.startDate}
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-brand mb-1 block text-[10px] font-bold tracking-widest uppercase">
                  End Date
                </p>
                <div className="text-ink flex items-center gap-1.5 text-sm font-bold">
                  <CalendarDays className="text-brand h-4 w-4 shrink-0" /> {booking.endDate}
                </div>
              </div>
              {(booking.actualHandoverAt || booking.actualReturnAt) && (
                <>
                  {booking.actualHandoverAt && (
                    <div className="border-brand/15 border-t pt-2.5">
                      <p className="text-ink-muted mb-0.5 block text-[10px] font-bold tracking-widest uppercase">
                        Actual Handover
                      </p>
                      <p className="text-ink text-xs font-semibold tabular-nums">
                        {new Date(booking.actualHandoverAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </p>
                    </div>
                  )}
                  {booking.actualReturnAt && (
                    <div className="border-brand/15 border-t pt-2.5">
                      <p className="text-ink-muted mb-0.5 block text-[10px] font-bold tracking-widest uppercase">
                        Actual Return
                      </p>
                      <p className="text-ink text-xs font-semibold tabular-nums">
                        {new Date(booking.actualReturnAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            {!['Completed', 'Cancelled'].includes(booking.status) && (
              <BookingExtendPanel
                bookingId={booking.id}
                currentEndDateIso={booking.rawEndDate}
                currentEndDateLabel={booking.endDate}
                currencySymbol={currencySymbol}
              />
            )}
          </div>

          {/* Extras */}
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <p className="dark:text-ink-muted mb-1 block text-xs font-bold tracking-widest text-gray-400 uppercase">
                Fulfillment
              </p>
              <p className="text-ink flex items-center gap-2 font-semibold">
                {booking.deliveryType === 'Delivery' ? (
                  <Truck className="h-4 w-4" />
                ) : (
                  <Store className="h-4 w-4" />
                )}
                {booking.deliveryType}
              </p>
            </div>
            <div>
              <p className="dark:text-ink-muted mb-1 block text-xs font-bold tracking-widest text-gray-400 uppercase">
                Insurance
              </p>
              <p className="text-ink flex items-center gap-2 font-semibold">
                <Shield className="h-4 w-4" /> {booking.insuranceType}
              </p>
            </div>
          </div>

          {/* Financials (derived strictly from live BookingPaymentsLedger query) */}
          {reversalBalanceWarning !== null && reversalBalanceWarning > 0 && (
            <div
              role="alert"
              className="border-warning-border bg-warning-tint text-warning flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Balance due {formatCurrency(reversalBalanceWarning, currencySymbol)} after reversal
                — review before handover.
              </span>
            </div>
          )}

          <div className="bg-surface dark:bg-surface-muted border-edge mt-2 rounded-xl border p-5 shadow-sm">
            <h4 className="text-brand border-edge mb-3 border-b pb-2 text-xs font-bold tracking-widest uppercase">
              Payment Summary
            </h4>
            <div className="space-y-2.5 text-sm">
              {booking.subtotal !== undefined && (
                <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between">
                  <span>Rental Subtotal</span>
                  <span className="tabular-nums">
                    {formatCurrency(booking.subtotal, currencySymbol)}
                  </span>
                </div>
              )}
              {booking.deliveryType === 'Delivery' && (
                <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between">
                  <span>Delivery Fee</span>
                  <span className="tabular-nums">
                    {formatCurrency(resolvedDeliveryFee, currencySymbol)}
                  </span>
                </div>
              )}
              {booking.insuranceType !== 'None' && (
                <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between">
                  <span>Insurance ({booking.insuranceType})</span>
                  <span className="tabular-nums">
                    {formatCurrency(insuranceCost, currencySymbol)}
                  </span>
                </div>
              )}
              {(booking.discount || 0) > 0 && (
                <div className="text-success flex items-center justify-between font-semibold">
                  <span>Discount Applied</span>
                  <span className="tabular-nums">
                    -{formatCurrency(booking.discount || 0, currencySymbol)}
                  </span>
                </div>
              )}
              {(booking.taxAmount || 0) > 0 &&
                (() => {
                  const snapshotShopState = resolveSnapshotShopState(
                    booking.shopState,
                    booking.taxType,
                    userBilling?.businessState,
                  );
                  const gstSplit = computeGstSplit({
                    taxAmount: booking.taxAmount || 0,
                    taxRate: booking.taxRate,
                    taxName: booking.taxName || userBilling?.taxName || 'GST',
                    taxType: booking.taxType,
                    shopState: snapshotShopState,
                    shopGstin: booking.taxType || booking.shopState ? null : userBilling?.taxId,
                    placeOfSupply: booking.placeOfSupply,
                  });
                  return (
                    <>
                      {gstSplit.placeOfSupply && (
                        <div className="text-ink-muted flex items-center justify-between text-xs">
                          <span>Place of Supply</span>
                          <span className="text-ink font-medium">
                            {gstSplit.placeOfSupply.name} ({gstSplit.placeOfSupply.code})
                          </span>
                        </div>
                      )}
                      {gstSplit.lines.map((line) => (
                        <div
                          key={line.label}
                          className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between"
                        >
                          <span>{line.label}</span>
                          <span className="tabular-nums">
                            {formatCurrency(line.amount, currencySymbol)}
                          </span>
                        </div>
                      ))}
                      <p className="text-ink-muted text-[11px]">
                        Prices are GST-exclusive (tax added above).
                      </p>
                    </>
                  );
                })()}

              {ledgerSummary && (
                <>
                  {ledgerSummary.lateFees > 0 && (
                    <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                      <span>Late Fees</span>
                      <span className="text-danger font-semibold tabular-nums">
                        +{formatCurrency(ledgerSummary.lateFees, currencySymbol)}
                      </span>
                    </div>
                  )}
                  {ledgerSummary.damageFees > 0 && (
                    <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                      <span>Damage Fees</span>
                      <span className="text-danger font-semibold tabular-nums">
                        +{formatCurrency(ledgerSummary.damageFees, currencySymbol)}
                      </span>
                    </div>
                  )}

                  <div className="text-ink border-edge-strong flex items-center justify-between border-t border-dashed pt-2 font-bold">
                    <span>Total Charged</span>
                    <span className="text-brand text-lg tabular-nums">
                      {formatCurrency(ledgerSummary.totalCharged, currencySymbol)}
                    </span>
                  </div>

                  <div className="border-edge mt-2 space-y-2 border-t pt-2">
                    {ledgerSummary.paymentsCollected > 0 && (
                      <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                        <span>Payments Collected</span>
                        <span className="text-success font-semibold tabular-nums">
                          -{formatCurrency(ledgerSummary.paymentsCollected, currencySymbol)}
                        </span>
                      </div>
                    )}
                    {ledgerSummary.depositApplied > 0 && (
                      <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                        <span>Deposit Applied</span>
                        <span className="text-indigo-700 dark:text-indigo-300 font-semibold tabular-nums">
                          -{formatCurrency(ledgerSummary.depositApplied, currencySymbol)}
                        </span>
                      </div>
                    )}
                    <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs font-semibold">
                      <span>Total Collected</span>
                      <span className="text-success tabular-nums">
                        {formatCurrency(ledgerSummary.collected, currencySymbol)}
                      </span>
                    </div>
                    {ledgerSummary.depositHeld > 0 && (
                      <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                        <span>Deposit Held</span>
                        <span className="tabular-nums">
                          {formatCurrency(ledgerSummary.depositHeld, currencySymbol)}
                        </span>
                      </div>
                    )}
                    {ledgerSummary.depositRefunded > 0 && (
                      <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                        <span>Deposit Refunded</span>
                        <span className="tabular-nums">
                          -{formatCurrency(ledgerSummary.depositRefunded, currencySymbol)}
                        </span>
                      </div>
                    )}
                    {(ledgerSummary.depositHeld > 0 || ledgerSummary.depositBalance > 0) && (
                      <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                        <span>Deposit Refundable</span>
                        <span className="text-brand font-semibold tabular-nums">
                          {formatCurrency(ledgerSummary.depositBalance, currencySymbol)}
                        </span>
                      </div>
                    )}
                    <div className="border-edge-strong text-danger flex items-center justify-between border-t border-dashed pt-2 font-bold">
                      <span>Balance Due</span>
                      <span className="tabular-nums">
                        {formatCurrency(ledgerSummary.amountDue, currencySymbol)}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Payments & Deposit Ledger */}
          <BookingPaymentsLedger
            bookingId={booking.id}
            currencySymbol={currencySymbol}
            defaultPendingAmount={ledgerSummary?.amountDue ?? 0}
            defaultDepositAmount={
              ledgerSummary && ledgerSummary.depositHeld > 0
                ? ledgerSummary.depositBalance
                : booking.securityDeposit || 0
            }
            isClosed={booking.status === 'Cancelled'}
            onReversalWarning={setReversalBalanceWarning}
          />
        </div>
      )}
    </Modal>
  );
}

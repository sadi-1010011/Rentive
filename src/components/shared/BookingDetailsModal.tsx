import React, { useState } from 'react';
import {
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
import { Button, Modal, StatusBadge } from '@/components/ui';
import { DELIVERY_FEE, INSURANCE_RATES, getPublicInvoiceRoute } from '@/constants';
import { toast } from '@/hooks/useToast';
import { getInclusiveRentalDays, isBookingFuture } from '@/lib/utils';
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
  onRecordPayment,
  onRequestCancel,
  onEditDraft,
  onConfirmDraft,
  onHandover,
  onMarkReturned,
  onDownloadInvoice,
}: BookingDetailsModalProps) {
  const [showRecordPayment, setShowRecordPayment] = useState(false);
  const [paymentAmountInput, setPaymentAmountInput] = useState('');
  const [sharingLink, setSharingLink] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const handleClose = () => {
    setShowRecordPayment(false);
    setPaymentAmountInput('');
    setCopiedLink(false);
    setShareUrl(null);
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

  const handleSavePayment = () => {
    if (!booking || !onRecordPayment) return;
    const amount = parseFloat(paymentAmountInput);
    onRecordPayment(booking, amount);
    if (!isNaN(amount) && amount > 0) {
      setShowRecordPayment(false);
      setPaymentAmountInput('');
    }
  };

  const insuranceCost = booking
    ? (() => {
        const days = getInclusiveRentalDays(
          booking.rawStartDate || booking.startDate,
          booking.rawEndDate || booking.endDate,
        );
        const count = booking.rentedAssets?.length || 1;
        return (INSURANCE_RATES[booking.insuranceType] ?? 0) * days * count;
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

  const footer = booking ? (
    hasBookingActions ? (
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        {onRequestCancel &&
          ['Draft', 'Upcoming', 'Ready for Pickup', 'Overdue Payment'].includes(booking.status) && (
            <button
              type="button"
              onClick={onRequestCancel}
              className="order-last w-full cursor-pointer rounded-lg px-4 py-2.5 text-center text-xs font-bold text-red-600 transition-colors hover:bg-red-50 sm:order-first sm:w-auto dark:hover:bg-red-950/40"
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

        {(booking.status === 'Ready for Pickup' || booking.status === 'Upcoming') && onHandover && (
          <Button
            variant="primary"
            className="w-full sm:w-auto"
            disabled={isUpdating || isBookingFuture(booking.rawStartDate)}
            title={
              isBookingFuture(booking.rawStartDate)
                ? `Scheduled for ${booking.startDate}`
                : 'Hand over item to customer'
            }
            onClick={(e) => onHandover(e, booking)}
          >
            Handover
          </Button>
        )}

        {(booking.status === 'Active' || booking.status === 'Out for Delivery') &&
          !isBookingFuture(booking.rawStartDate) &&
          onMarkReturned && (
            <Button
              variant="primary"
              className="bg-success w-full border-transparent text-white hover:bg-[#1a4a20] sm:w-auto"
              disabled={isUpdating}
              onClick={(e) => onMarkReturned(e, booking)}
            >
              Mark Returned
            </Button>
          )}

        {onDownloadInvoice && (
          <Button
            variant="secondary"
            className="border-brand text-brand hover:bg-brand-tint dark:bg-surface-muted w-full bg-[#fffcf5] sm:w-auto"
            icon={<Download className="h-4 w-4" />}
            onClick={() => onDownloadInvoice(booking)}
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
                    className="border-edge bg-surface text-ink-secondary hover:text-brand flex h-8 w-8 items-center justify-center rounded-xl border transition-colors"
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
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-green-200 bg-green-50 text-green-700 transition-colors hover:bg-green-100 dark:border-green-900/50 dark:bg-green-950/60 dark:text-green-400"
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

          {booking.status === 'Cancelled' && booking.cancellationReason && (
            <div className="rounded-xl border border-[#93000a]/20 bg-[#ffdad6]/50 p-4 dark:bg-red-950/40">
              <p className="mb-1 block text-[10px] font-bold tracking-widest text-[#93000a] uppercase dark:text-red-300">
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
                <div className="space-y-1">
                  {booking.rentedAssets.map((asset, idx) => (
                    <div
                      key={asset.id || `${asset.name}-${idx}`}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-ink font-semibold">{asset.name}</span>
                      <span className="text-ink-subtle text-xs">
                        {currencySymbol}
                        {asset.rate}/day
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-ink font-semibold">{booking.assetName}</p>
              )}
            </div>

            <div className="bg-brand-tint border-brand/20 dark:border-brand-accent/30 grid grid-cols-2 gap-4 rounded-xl border p-4">
              <div>
                <p className="text-brand mb-1 block text-[10px] font-bold tracking-widest uppercase">
                  Start Date
                </p>
                <div className="text-ink flex items-center gap-1.5 text-sm font-bold">
                  <CalendarDays className="text-brand h-4 w-4" /> {booking.startDate}
                </div>
              </div>
              <div>
                <p className="text-brand mb-1 block text-[10px] font-bold tracking-widest uppercase">
                  End Date
                </p>
                <div className="text-ink flex items-center gap-1.5 text-sm font-bold">
                  <CalendarDays className="text-brand h-4 w-4" /> {booking.endDate}
                </div>
              </div>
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

          {/* Financials */}
          <div className="bg-surface dark:bg-surface-muted border-edge mt-2 rounded-xl border p-5 shadow-sm">
            <h4 className="text-brand border-edge mb-3 border-b pb-2 text-xs font-bold tracking-widest uppercase">
              Payment Summary
            </h4>
            <div className="space-y-2.5 text-sm">
              {booking.subtotal !== undefined && (
                <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between">
                  <span>Rental Subtotal</span>
                  <span>
                    {currencySymbol}
                    {booking.subtotal.toFixed(2)}
                  </span>
                </div>
              )}
              {booking.deliveryType === 'Delivery' && (
                <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between">
                  <span>Delivery Fee</span>
                  <span>
                    {currencySymbol}
                    {DELIVERY_FEE.toFixed(2)}
                  </span>
                </div>
              )}
              {booking.insuranceType !== 'None' && (
                <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between">
                  <span>Insurance ({booking.insuranceType})</span>
                  <span>
                    {currencySymbol}
                    {insuranceCost.toFixed(2)}
                  </span>
                </div>
              )}
              {(booking.discount || 0) > 0 && (
                <div className="flex items-center justify-between font-semibold text-[#25D366]">
                  <span>Discount Applied</span>
                  <span>
                    -{currencySymbol}
                    {booking.discount?.toFixed(2)}
                  </span>
                </div>
              )}

              <div className="text-ink border-edge-strong flex items-center justify-between border-t border-dashed pt-2 font-bold">
                <span>Total Rent</span>
                <span className="text-brand text-lg">
                  {currencySymbol}
                  {booking.total.toFixed(2)}
                </span>
              </div>

              {(booking.advancePaid !== undefined || booking.securityDeposit !== undefined) && (
                <div className="border-edge mt-2 space-y-2 border-t pt-2">
                  {(booking.advancePaid || 0) > 0 && (
                    <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                      <span>Advance Paid Upfront</span>
                      <span>
                        -{currencySymbol}
                        {booking.advancePaid?.toFixed(2)}
                      </span>
                    </div>
                  )}
                  {(booking.securityDeposit || 0) > 0 && (
                    <div className="text-ink-subtle dark:text-ink-secondary flex items-center justify-between text-xs">
                      <span>Refundable Security Deposit</span>
                      <span>
                        {currencySymbol}
                        {booking.securityDeposit?.toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div className="border-edge-strong flex items-center justify-between border-t border-dashed pt-2 font-bold text-[#93000a] dark:text-red-400">
                    <span>Balance Rent Pending</span>
                    <span>
                      {currencySymbol}
                      {Math.max(0, booking.total - (booking.advancePaid || 0)).toFixed(2)}
                    </span>
                  </div>
                  {onRecordPayment &&
                    booking.status !== 'Cancelled' &&
                    booking.total - (booking.advancePaid || 0) > 0 && (
                      <div className="pt-2">
                        {!showRecordPayment ? (
                          <button
                            type="button"
                            onClick={() => {
                              const pending = Math.max(
                                0,
                                booking.total - (booking.advancePaid || 0),
                              );
                              setPaymentAmountInput(pending.toFixed(2));
                              setShowRecordPayment(true);
                            }}
                            className="border-brand text-brand hover:bg-brand-tint w-full cursor-pointer rounded-lg border py-2 text-xs font-bold transition-colors"
                          >
                            Record Payment
                          </button>
                        ) : (
                          <div className="bg-surface-muted border-edge flex items-center gap-2 rounded-xl border p-2">
                            <input
                              type="number"
                              min="1"
                              step="any"
                              aria-label="Payment amount"
                              value={paymentAmountInput}
                              onChange={(e) => setPaymentAmountInput(e.target.value)}
                              placeholder="Amount"
                              className="border-edge-strong bg-surface text-ink h-8 w-full rounded-lg border px-2.5 text-xs outline-none"
                            />
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={handleSavePayment}
                              disabled={isUpdating}
                              className="h-8 min-h-0 shrink-0 px-3 text-xs"
                            >
                              Save
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setShowRecordPayment(false)}
                              className="h-8 min-h-0 shrink-0 px-2 text-xs"
                            >
                              Cancel
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                </div>
              )}
            </div>
          </div>

          {/* Payments & Deposit Ledger */}
          <BookingPaymentsLedger
            bookingId={booking.id}
            currencySymbol={currencySymbol}
            defaultPendingAmount={Math.max(0, booking.total - (booking.advancePaid || 0))}
            defaultDepositAmount={booking.securityDeposit || 0}
            isClosed={booking.status === 'Cancelled'}
          />
        </div>
      )}
    </Modal>
  );
}

import { useState } from 'react';
import { Check, CheckCircle2, FileText, Link2, Loader2, MessageCircle } from 'lucide-react';
import { bookingsApi } from '@/api';
import { Button } from '@/components/ui';
import { getPublicInvoiceRoute } from '@/constants';
import { toast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/utils';
import type { Customer } from '@/types';

interface BookingSuccessViewProps {
  customer: Customer | null;
  bookingIds: string[];
  periodLabel?: string;
  durationLabel?: string;
  advancePaid: number;
  securityDeposit: number;
  balanceDue: number;
  currencySymbol: string;
  onViewDetails: (bookingId?: string) => void;
  onBackToBookings: () => void;
}

// Uses shared formatCurrency from @/lib/utils (no duplicate formatter).

export function BookingSuccessView({
  customer,
  bookingIds,
  periodLabel,
  durationLabel,
  advancePaid,
  securityDeposit,
  balanceDue,
  currencySymbol,
  onViewDetails,
  onBackToBookings,
}: BookingSuccessViewProps) {
  const [sharingLink, setSharingLink] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const primaryBookingId = bookingIds[0];

  const handleCopyInvoiceLink = async () => {
    if (!primaryBookingId || sharingLink) return;
    setSharingLink(true);
    try {
      const token = await bookingsApi.ensureShareToken(primaryBookingId);
      const url = `${window.location.origin}${getPublicInvoiceRoute(token)}`;
      setShareUrl(url);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopiedLink(true);
      toast.success('Live invoice link copied! WhatsApp button updated.');
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      toast.error('Could not generate invoice link.');
    } finally {
      setSharingLink(false);
    }
  };

  return (
    <div className="animate-slideUp mx-auto flex max-w-xl flex-col items-center pt-4 pb-8 text-center md:pt-8 md:pb-6">
      <div className="border-success-border bg-success-tint mb-4 flex h-20 w-20 items-center justify-center rounded-full border shadow-sm md:mb-6 md:h-24 md:w-24">
        <CheckCircle2 className="text-success h-10 w-10 md:h-12 md:w-12" />
      </div>
      <h2 className="text-ink mb-1.5 text-2xl font-bold tracking-tight md:mb-2 md:text-3xl">
        Booking Confirmed!
      </h2>
      <p className="text-ink-subtle mb-5 text-sm md:mb-8 md:text-base">
        Your booking for {customer?.name} has been successfully created.
      </p>

      <div className="bg-surface border-edge-strong mb-5 w-full space-y-3 rounded-2xl border p-4 text-left shadow-sm md:mb-8 md:space-y-4 md:p-6">
        <h3 className="text-ink-subtle border-edge border-b pb-2 text-xs font-bold tracking-widest uppercase md:text-sm">
          Transaction Details
        </h3>
        <div className="space-y-2.5 tabular-nums md:space-y-3">
          {bookingIds.map((id) => (
            <div key={id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-ink text-sm font-semibold">Booking ID</span>
              <span className="text-brand bg-brand-tint border-brand/20 rounded border px-2 py-0.5 font-mono text-xs break-all sm:text-sm">
                {id}
              </span>
            </div>
          ))}
          {periodLabel && (
            <div className="flex flex-col gap-0.5 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-ink text-sm font-semibold">Rental Period</span>
              <span className="text-ink text-xs font-bold tabular-nums sm:text-right">
                {periodLabel}
                {durationLabel ? (
                  <span className="text-ink-muted block text-[11px] font-medium">
                    {durationLabel}
                  </span>
                ) : null}
              </span>
            </div>
          )}
          {advancePaid > 0 && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-ink min-w-0 text-sm font-semibold">Amount Paid</span>
              <span className="text-success shrink-0 text-sm font-bold">
                {formatCurrency(advancePaid, currencySymbol)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-ink min-w-0 text-sm font-semibold">
              Security Deposit (held, refundable)
            </span>
            <span className="text-brand shrink-0 text-sm font-bold">
              {formatCurrency(securityDeposit, currencySymbol)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-ink min-w-0 text-sm font-semibold">Total Balance Due</span>
            <span className="text-danger shrink-0 text-sm font-bold">
              {formatCurrency(balanceDue, currencySymbol)}
            </span>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-md space-y-2.5 md:space-y-3">
        <a
          href={`https://wa.me/${customer?.phone ? customer.phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(
            shareUrl
              ? `Hi ${customer?.name}, your booking is confirmed! ID: ${primaryBookingId}.${periodLabel ? ` Period: ${periodLabel}.` : ''} Total Balance Due: ${formatCurrency(balanceDue, currencySymbol)}. View invoice: ${shareUrl}`
              : `Hi ${customer?.name}, your booking is confirmed! ID: ${primaryBookingId}.${periodLabel ? ` Period: ${periodLabel}.` : ''} Total Balance Due: ${formatCurrency(balanceDue, currencySymbol)}`,
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 md:h-13"
        >
          <MessageCircle className="h-5 w-5" /> Send WhatsApp Confirmation
        </a>

        {primaryBookingId && (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={sharingLink}
            icon={
              sharingLink ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
              ) : copiedLink ? (
                <Check className="text-success h-4.5 w-4.5" />
              ) : (
                <Link2 className="h-4.5 w-4.5" />
              )
            }
            onClick={() => {
              void handleCopyInvoiceLink();
            }}
            className="border-brand/40 text-brand h-12 w-full md:h-13"
          >
            {copiedLink ? 'Invoice Link Copied' : 'Copy Live Invoice Link'}
          </Button>
        )}

        <Button
          type="button"
          variant="primary"
          size="lg"
          icon={<FileText className="h-5 w-5" />}
          onClick={() => onViewDetails(bookingIds[0])}
          className="h-12 w-full md:h-13"
        >
          View Booking Details
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={onBackToBookings}
          className="h-12 w-full md:h-13"
        >
          Back to Bookings
        </Button>
      </div>
    </div>
  );
}

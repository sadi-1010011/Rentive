import { useEffect, useState } from 'react';
import { Loader2, MessageCircle, Printer } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { publicApi, type PublicInvoicePayload } from '@/api';
import { SeoHead } from '@/components/shared/SeoHead';
import { Button, StatusBadge, ThemeSwitcher } from '@/components/ui';
import { ROUTES } from '@/constants';
import { formatDate, getCurrencySymbol, getInclusiveRentalDays } from '@/lib/utils';

export default function PublicInvoicePage() {
  const { token } = useParams<{ token: string }>();
  const [payload, setPayload] = useState<PublicInvoicePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Invalid invoice link.');
      setLoading(false);
      return;
    }

    publicApi
      .getInvoiceByToken(token)
      .then((res) => setPayload(res))
      .catch(() => setError('This invoice link was not found or is no longer available.'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="bg-canvas text-ink-muted flex min-h-screen items-center justify-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading invoice...
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="bg-canvas text-ink flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <img src="/favicon.svg" alt="Rentive logo" className="h-12 w-12 rounded-xl" />
        <h1 className="font-display text-2xl font-bold">Invoice Unavailable</h1>
        <p className="text-ink-secondary max-w-md text-sm">{error}</p>
        <Link
          to={ROUTES.LANDING}
          className="bg-brand text-brand-contrast rounded-xl px-5 py-2.5 text-sm font-bold"
        >
          Back to Rentive
        </Link>
      </div>
    );
  }

  const { invoiceNumber, booking, business, ledger: rawLedger } = payload;
  const sym = getCurrencySymbol(business.currency);
  const days = getInclusiveRentalDays(booking.start_date, booking.end_date);
  const assets = booking.booking_assets || [];
  const insuranceRate =
    booking.insurance_type === 'Premium'
      ? business.insurancePremiumRate
      : booking.insurance_type === 'Basic'
        ? business.insuranceBasicRate
        : 0;
  const insuranceCost = insuranceRate * days * (assets.length || 1);
  const ledger = rawLedger ?? {
    rentCharged: 0,
    lateFees: 0,
    damageFees: 0,
    extraFees: 0,
    totalCharged: 0,
    paymentsCollected: 0,
    depositApplied: 0,
    collected: 0,
    amountDue: 0,
    overpaid: 0,
    depositHeld: 0,
    depositRefunded: 0,
    depositBalance: 0,
  };
  const phoneDigits = (business.phone || '').replace(/\D/g, '');

  return (
    <div className="bg-canvas text-ink min-h-screen font-sans">
      <SeoHead
        title={`Invoice ${invoiceNumber} — ${business.name}`}
        description={`View rental invoice ${invoiceNumber} issued by ${business.name}.`}
        path={`/i/${token}`}
        noIndex
      />

      {/* Top Action Bar (hidden when printing) */}
      <header className="border-edge bg-canvas/85 sticky top-0 z-20 border-b backdrop-blur-xl print:hidden">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <img src="/favicon.svg" alt="Rentive logo" className="h-7 w-7 rounded-lg" />
            <span className="font-display text-sm font-bold">{business.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeSwitcher compact layoutId="publicInvoiceTheme" />
            <Button
              variant="primary"
              size="sm"
              icon={<Printer className="h-3.5 w-3.5" />}
              onClick={() => window.print()}
            >
              Print / PDF
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12 print:py-0">
        <article className="bg-surface border-edge space-y-8 rounded-3xl border p-6 shadow-sm sm:p-10 print:border-0 print:p-0 print:shadow-none">
          {/* Header */}
          <div className="border-edge flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-start">
            <div>
              {business.logoUrl && (
                <img
                  src={business.logoUrl}
                  alt={business.name}
                  className="mb-2.5 max-h-11 max-w-[160px] object-contain"
                />
              )}
              <h1 className="font-display text-brand dark:text-brand-accent text-2xl font-bold tracking-tight">
                {business.name}
              </h1>
              {business.address && (
                <p className="text-ink-muted mt-1 text-xs">{business.address}</p>
              )}
              {business.taxId && (
                <p className="text-ink-secondary mt-1 text-xs font-bold">
                  Tax ID / GSTIN: {business.taxId}
                </p>
              )}
              {business.phone && (
                <p className="text-ink-muted mt-0.5 text-xs">{business.phone}</p>
              )}
            </div>

            <div className="sm:text-right">
              <p className="font-display text-ink text-xl font-bold tracking-tight">INVOICE</p>
              <p className="text-ink font-mono text-sm font-bold">{invoiceNumber}</p>
              <div className="mt-2 sm:flex sm:justify-end">
                <StatusBadge status={booking.status} type="booking" />
              </div>
            </div>
          </div>

          {/* Client & Dates */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <p className="text-ink-muted mb-1.5 text-[11px] font-bold tracking-widest uppercase">
                Billed To
              </p>
              <p className="text-ink text-base font-bold">
                {booking.customers?.name || 'Customer'}
              </p>
              {booking.customers?.email && (
                <p className="text-ink-secondary text-xs">{booking.customers.email}</p>
              )}
              {booking.customers?.phone && (
                <p className="text-ink-secondary text-xs">{booking.customers.phone}</p>
              )}
            </div>

            <div className="space-y-1 text-xs sm:text-right">
              <p className="text-ink-muted mb-1.5 text-[11px] font-bold tracking-widest uppercase">
                Rental Period
              </p>
              <p className="text-ink font-semibold">
                {formatDate(booking.start_date)} – {formatDate(booking.end_date)} ({days} day
                {days === 1 ? '' : 's'})
              </p>
              <p className="text-ink-secondary">
                Fulfillment: <strong>{booking.delivery_type || 'Pickup'}</strong>
              </p>
              {booking.payment_method && (
                <p className="text-ink-secondary">
                  Payment Method: <strong>{booking.payment_method}</strong>
                </p>
              )}
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-edge bg-surface-field text-ink-muted border-y text-[11px] font-bold tracking-wider uppercase">
                  <th className="px-3 py-3">Item</th>
                  <th className="px-3 py-3 text-right">Daily Rate</th>
                  <th className="px-3 py-3 text-right">Days</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-edge divide-y">
                {assets.map((ba, idx) => {
                  const rate = Number(ba.assets?.daily_rate ?? 0);
                  return (
                    <tr key={`${ba.assets?.sku || idx}`}>
                      <td className="px-3 py-3">
                        <p className="text-ink font-semibold">{ba.assets?.name || 'Asset'}</p>
                        {ba.assets?.sku && (
                          <p className="text-ink-muted font-mono text-[11px]">{ba.assets.sku}</p>
                        )}
                      </td>
                      <td className="text-ink-secondary tabular-nums px-3 py-3 text-right">
                        {sym}
                        {rate.toFixed(2)}
                      </td>
                      <td className="text-ink-secondary tabular-nums px-3 py-3 text-right">
                        {days}
                      </td>
                      <td className="text-ink tabular-nums px-3 py-3 text-right font-semibold">
                        {sym}
                        {(rate * days).toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="bg-surface-field border-edge ml-auto w-full max-w-xs space-y-2 rounded-2xl border p-5 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-secondary">Subtotal</span>
              <span className="text-ink tabular-nums font-semibold">
                {sym}
                {Number(booking.subtotal ?? 0).toFixed(2)}
              </span>
            </div>
            {booking.delivery_type === 'Delivery' && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Delivery Fee</span>
                <span className="text-ink tabular-nums font-semibold">
                  {sym}
                  {business.defaultDeliveryFee.toFixed(2)}
                </span>
              </div>
            )}
            {insuranceCost > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Protection ({booking.insurance_type})</span>
                <span className="text-ink tabular-nums font-semibold">
                  {sym}
                  {insuranceCost.toFixed(2)}
                </span>
              </div>
            )}
            {Number(booking.discount ?? 0) > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span className="font-semibold">Discount</span>
                <span className="tabular-nums font-semibold">
                  -{sym}
                  {Number(booking.discount).toFixed(2)}
                </span>
              </div>
            )}
            {Number(booking.tax_amount ?? 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">
                  {booking.tax_name || business.taxName}
                  {booking.tax_rate ? ` (${booking.tax_rate}%)` : ''}
                </span>
                <span className="text-ink tabular-nums font-semibold">
                  {sym}
                  {Number(booking.tax_amount).toFixed(2)}
                </span>
              </div>
            )}
            {ledger.lateFees > 0 && (
              <div className="flex justify-between text-red-600 dark:text-red-400">
                <span>Late Fees</span>
                <span className="tabular-nums font-semibold">
                  +{sym}
                  {ledger.lateFees.toFixed(2)}
                </span>
              </div>
            )}
            {ledger.damageFees > 0 && (
              <div className="flex justify-between text-red-600 dark:text-red-400">
                <span>Damage Fees</span>
                <span className="tabular-nums font-semibold">
                  +{sym}
                  {ledger.damageFees.toFixed(2)}
                </span>
              </div>
            )}
            <div className="border-edge-strong flex justify-between border-t pt-2.5 text-base font-bold">
              <span className="text-ink">Total Charges</span>
              <span className="text-brand dark:text-brand-accent tabular-nums">
                {sym}
                {ledger.totalCharged.toFixed(2)}
              </span>
            </div>
            {ledger.paymentsCollected > 0 && (
              <div className="flex justify-between pt-1 text-emerald-700 dark:text-emerald-400">
                <span>Payments Collected</span>
                <span className="tabular-nums font-semibold">
                  -{sym}
                  {ledger.paymentsCollected.toFixed(2)}
                </span>
              </div>
            )}
            {ledger.depositApplied > 0 && (
              <div className="flex justify-between text-indigo-700 dark:text-indigo-300">
                <span>Deposit Applied</span>
                <span className="tabular-nums font-semibold">
                  -{sym}
                  {ledger.depositApplied.toFixed(2)}
                </span>
              </div>
            )}
            {ledger.depositHeld > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Deposit Held</span>
                <span className="text-ink tabular-nums font-semibold">
                  {sym}
                  {ledger.depositHeld.toFixed(2)}
                </span>
              </div>
            )}
            {ledger.depositRefunded > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Deposit Refunded</span>
                <span className="text-ink tabular-nums font-semibold">
                  -{sym}
                  {ledger.depositRefunded.toFixed(2)}
                </span>
              </div>
            )}
            {(ledger.depositHeld > 0 || ledger.depositBalance > 0) && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Deposit Refundable</span>
                <span className="text-ink tabular-nums font-semibold">
                  {sym}
                  {ledger.depositBalance.toFixed(2)}
                </span>
              </div>
            )}
            <div className="border-edge flex justify-between border-t pt-2 text-sm font-bold text-red-600 dark:text-red-400">
              <span>Balance Due</span>
              <span className="tabular-nums">
                {sym}
                {ledger.amountDue.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Terms & Footer */}
          <div className="border-edge text-ink-muted space-y-3 border-t pt-6 text-center text-xs">
            {business.invoiceTerms && (
              <p className="text-ink-secondary italic">{business.invoiceTerms}</p>
            )}
            {phoneDigits && (
              <div className="print:hidden">
                <a
                  href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hi ${business.name}, regarding invoice ${invoiceNumber}.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Questions? Message on WhatsApp
                </a>
              </div>
            )}
            <p className="text-[11px]">
              Powered by{' '}
              <Link to={ROUTES.LANDING} className="text-brand font-semibold hover:underline">
                Rentive
              </Link>
            </p>
          </div>
        </article>
      </main>
    </div>
  );
}

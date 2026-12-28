import { useEffect, useState } from 'react';
import { Loader2, MessageCircle, Printer } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { publicApi, type PublicInvoicePayload } from '@/api';
import { SeoHead } from '@/components/shared/SeoHead';
import { Button, StatusBadge } from '@/components/ui';
import { ROUTES } from '@/constants';
import {
  calculateBillableDuration,
  computeGstSplit,
  formatShopRange,
  formatStateWithCode,
  resolveSnapshotShopField,
  resolveSnapshotShopState,
} from '@/lib/domain';
import { formatCurrency, getCurrencySymbol } from '@/lib/utils';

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
      <div className="invoice-light bg-canvas text-ink flex min-h-screen items-center justify-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading invoice...
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="invoice-light bg-canvas text-ink flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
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
  const pickupIso = booking.pickup_at || booking.start_date;
  const returnIso = booking.return_at || booking.end_date;
  const invoiceTz = booking.booking_timezone || business.timezone;
  const periodRangeLabel = formatShopRange(pickupIso, returnIso, invoiceTz);
  const days =
    booking.pricing_days_snapshot && booking.pricing_days_snapshot >= 1
      ? booking.pricing_days_snapshot
      : calculateBillableDuration(pickupIso, returnIso).billableDays;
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
  const sacCode = (business.sacCode || '').trim();
  const hasSac = Boolean(sacCode);
  const effectiveShopName =
    resolveSnapshotShopField(booking.shop_name, booking.tax_type, business.name) || 'Rentive';
  const effectiveShopAddress = resolveSnapshotShopField(
    booking.shop_address,
    booking.tax_type,
    business.address,
  );
  const effectiveShopGstin = resolveSnapshotShopField(
    booking.shop_gstin,
    booking.tax_type,
    business.taxId,
  );
  const effectiveShopState = resolveSnapshotShopState(
    booking.shop_state,
    booking.tax_type,
    business.state,
  );
  const shopStateLabel = formatStateWithCode(effectiveShopState);
  const shopEmail = (business.email || '').trim();
  const gstSplit = computeGstSplit({
    taxAmount: Number(booking.tax_amount ?? 0),
    taxRate: booking.tax_rate,
    taxName: booking.tax_name || business.taxName,
    taxType: booking.tax_type,
    shopState: effectiveShopState,
    shopGstin: booking.tax_type || booking.shop_state ? null : business.taxId,
    placeOfSupply: booking.place_of_supply,
  });

  return (
    <div className="invoice-light bg-canvas text-ink min-h-screen font-sans">
      <style>{`@media print { @page { size: A4; margin: 10mm; } }`}</style>
      <SeoHead
        title={`Invoice ${invoiceNumber} — ${effectiveShopName}`}
        description={`View rental invoice ${invoiceNumber} issued by ${effectiveShopName}.`}
        path={`/i/${token}`}
        noIndex
      />

      {/* Top Action Bar (hidden when printing) */}
      <header className="border-edge bg-canvas/85 sticky top-0 z-20 border-b backdrop-blur-xl print:hidden">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <img src="/favicon.svg" alt="Rentive logo" className="h-7 w-7 shrink-0 rounded-lg" />
            <span className="font-display truncate text-sm font-bold">{effectiveShopName}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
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

      <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12 print:max-w-none print:px-0 print:py-0">
        <article className="bg-surface border-edge space-y-8 rounded-3xl border p-6 shadow-sm sm:p-10 print:space-y-4 print:rounded-none print:border-0 print:p-0 print:shadow-none">
          {/* Header */}
          <div className="border-edge flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-start print:pb-3">
            <div>
              {business.logoUrl && (
                <img
                  src={business.logoUrl}
                  alt={effectiveShopName}
                  className="mb-2.5 max-h-11 max-w-[160px] object-contain"
                />
              )}
              <h1 className="font-display text-brand-text text-2xl font-bold tracking-tight break-words">
                {effectiveShopName}
              </h1>
              {effectiveShopAddress && (
                <p className="text-ink-muted mt-1 text-xs break-words">{effectiveShopAddress}</p>
              )}
              {shopStateLabel && (
                <p className="text-ink-muted mt-0.5 text-xs">State: {shopStateLabel}</p>
              )}
              {effectiveShopGstin && (
                <p className="text-ink-secondary mt-1 text-xs font-bold">
                  GSTIN: {effectiveShopGstin}
                </p>
              )}
              {business.phone && (
                <p className="text-ink-muted mt-0.5 text-xs">{business.phone}</p>
              )}
            </div>

            <div className="sm:text-right">
              <p className="font-display text-ink text-xl font-bold tracking-tight">TAX INVOICE</p>
              <p className="text-ink font-mono text-sm font-bold">{invoiceNumber}</p>
              {gstSplit.placeOfSupply && (
                <p className="text-ink-secondary mt-1 text-xs">
                  Place of Supply:{' '}
                  <strong>
                    {gstSplit.placeOfSupply.name} ({gstSplit.placeOfSupply.code})
                  </strong>
                </p>
              )}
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
              <p className="text-ink text-base font-bold break-words">
                {booking.customers?.name || 'Customer'}
              </p>
              {booking.customers?.email && (
                <p className="text-ink-secondary text-xs break-all">{booking.customers.email}</p>
              )}
              {booking.customers?.phone && (
                <p className="text-ink-secondary text-xs">{booking.customers.phone}</p>
              )}
            </div>

            <div className="space-y-1 text-xs sm:text-right">
              <p className="text-ink-muted mb-1.5 text-[11px] font-bold tracking-widest uppercase">
                Rental Period
              </p>
              <p className="text-ink font-semibold tabular-nums">
                {periodRangeLabel} ({days} day{days === 1 ? '' : 's'})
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
                  <th className="px-3 py-3 print:py-2">Item</th>
                  {hasSac && <th className="px-3 py-3 print:py-2">SAC</th>}
                  <th className="px-3 py-3 text-right print:py-2">Daily Rate</th>
                  <th className="px-3 py-3 text-right print:py-2">Days</th>
                  <th className="px-3 py-3 text-right print:py-2">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-edge divide-y">
                {assets.map((ba, idx) => {
                  const rate = Number(ba.assets?.daily_rate ?? 0);
                  return (
                    <tr key={`${ba.assets?.sku || idx}`}>
                      <td className="px-3 py-3 print:py-2">
                        <p className="text-ink font-semibold">{ba.assets?.name || 'Asset'}</p>
                        {ba.assets?.sku && (
                          <p className="text-ink-muted font-mono text-[11px]">{ba.assets.sku}</p>
                        )}
                      </td>
                      {hasSac && (
                        <td className="text-ink-secondary font-mono text-xs px-3 py-3 print:py-2">
                          {sacCode}
                        </td>
                      )}
                      <td className="text-ink-secondary tabular-nums px-3 py-3 text-right print:py-2">
                        {formatCurrency(rate, sym)}
                      </td>
                      <td className="text-ink-secondary tabular-nums px-3 py-3 text-right print:py-2">
                        {days}
                      </td>
                      <td className="text-ink tabular-nums px-3 py-3 text-right font-semibold print:py-2">
                        {formatCurrency(rate * days, sym)}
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
                {formatCurrency(Number(booking.subtotal ?? 0), sym)}
              </span>
            </div>
            {booking.delivery_type === 'Delivery' && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Delivery Fee</span>
                <span className="text-ink tabular-nums font-semibold">
                  {formatCurrency(business.defaultDeliveryFee, sym)}
                </span>
              </div>
            )}
            {insuranceCost > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Protection ({booking.insurance_type})</span>
                <span className="text-ink tabular-nums font-semibold">
                  {formatCurrency(insuranceCost, sym)}
                </span>
              </div>
            )}
            {Number(booking.discount ?? 0) > 0 && (
              <div className="text-success flex justify-between">
                <span className="font-semibold">Discount</span>
                <span className="tabular-nums font-semibold">
                  -{formatCurrency(Number(booking.discount), sym)}
                </span>
              </div>
            )}
            {gstSplit.lines.map((line) => (
              <div key={line.label} className="flex justify-between">
                <span className="text-ink-secondary">{line.label}</span>
                <span className="text-ink tabular-nums font-semibold">
                  {formatCurrency(line.amount, sym)}
                </span>
              </div>
            ))}
            {gstSplit.lines.length > 0 && (
              <p className="text-ink-muted text-[10.5px]">
                Prices are GST-exclusive (tax added above).
              </p>
            )}
            {ledger.lateFees > 0 && (
              <div className="text-danger flex justify-between">
                <span>Late Fees</span>
                <span className="tabular-nums font-semibold">
                  +{formatCurrency(ledger.lateFees, sym)}
                </span>
              </div>
            )}
            {ledger.damageFees > 0 && (
              <div className="text-danger flex justify-between">
                <span>Damage Fees</span>
                <span className="tabular-nums font-semibold">
                  +{formatCurrency(ledger.damageFees, sym)}
                </span>
              </div>
            )}
            <div className="border-edge-strong flex justify-between border-t pt-2.5 text-base font-bold">
              <span className="text-ink">Total Charges</span>
              <span className="text-brand-text tabular-nums">
                {formatCurrency(ledger.totalCharged, sym)}
              </span>
            </div>
            {ledger.paymentsCollected > 0 && (
              <div className="text-success flex justify-between pt-1">
                <span>Payments Collected</span>
                <span className="tabular-nums font-semibold">
                  -{formatCurrency(ledger.paymentsCollected, sym)}
                </span>
              </div>
            )}
            {ledger.depositApplied > 0 && (
              <div className="text-brand-text flex justify-between">
                <span>Deposit Applied</span>
                <span className="tabular-nums font-semibold">
                  -{formatCurrency(ledger.depositApplied, sym)}
                </span>
              </div>
            )}
            {ledger.depositHeld > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Deposit Held</span>
                <span className="text-ink tabular-nums font-semibold">
                  {formatCurrency(ledger.depositHeld, sym)}
                </span>
              </div>
            )}
            {ledger.depositRefunded > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Deposit Refunded</span>
                <span className="text-ink tabular-nums font-semibold">
                  -{formatCurrency(ledger.depositRefunded, sym)}
                </span>
              </div>
            )}
            {(ledger.depositHeld > 0 || ledger.depositBalance > 0) && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Deposit Refundable</span>
                <span className="text-ink tabular-nums font-semibold">
                  {formatCurrency(ledger.depositBalance, sym)}
                </span>
              </div>
            )}
            <div className="border-edge text-danger flex justify-between border-t pt-2 text-sm font-bold">
              <span>Balance Due</span>
              <span className="tabular-nums">{formatCurrency(ledger.amountDue, sym)}</span>
            </div>
          </div>

          {/* Terms & Footer */}
          <div className="border-edge text-ink-muted space-y-2 border-t pt-6 text-center text-xs print:pt-3">
            {business.invoiceTerms && (
              <p className="text-ink-secondary italic">{business.invoiceTerms}</p>
            )}
            <div className="space-y-0.5">
              <p className="text-ink font-semibold">{effectiveShopName}</p>
              {(business.phone || shopEmail) && (
                <p>
                  {[business.phone ? `Phone: ${business.phone}` : '', shopEmail ? `Email: ${shopEmail}` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
              {effectiveShopGstin && (
                <p>
                  GSTIN: <strong className="text-ink-secondary">{effectiveShopGstin}</strong>
                </p>
              )}
            </div>
            {phoneDigits && (
              <div className="pt-1 print:hidden">
                <a
                  href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hi ${effectiveShopName}, regarding invoice ${invoiceNumber}.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-800"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Questions? Message on WhatsApp
                </a>
              </div>
            )}
            <p className="text-[10px]">Generated by Rentive</p>
          </div>
        </article>
      </main>
    </div>
  );
}

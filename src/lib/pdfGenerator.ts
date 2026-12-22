import type { BillingSettings, Booking, PaymentLedgerSummary } from '@/types';
import { getBookingLedger } from '@/api/mappers';
import { DELIVERY_FEE, INSURANCE_RATES, SUPPORT_CONTACT } from '@/constants';
import { getCurrencySymbol, getInclusiveRentalDays } from '@/lib/utils';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function downloadInvoice(
  booking: Booking,
  businessName = 'Rentive',
  currency = 'INR',
  billing?: BillingSettings,
  ledgerOverride?: PaymentLedgerSummary,
): Promise<void> {
  const ledger = ledgerOverride ?? booking.ledger ?? getBookingLedger(booking);
  const sym = escapeHtml(getCurrencySymbol(currency));
  const days = getInclusiveRentalDays(
    booking.rawStartDate || booking.startDate,
    booking.rawEndDate || booking.endDate,
  );
  const assetCount = booking.rentedAssets?.length || 1;
  const resolvedDeliveryFee = billing?.defaultDeliveryFee ?? DELIVERY_FEE;
  const insuranceRate =
    booking.insuranceType === 'Premium'
      ? (billing?.insurancePremiumRate ?? INSURANCE_RATES.Premium)
      : booking.insuranceType === 'Basic'
        ? (billing?.insuranceBasicRate ?? INSURANCE_RATES.Basic)
        : 0;
  const insuranceCost = insuranceRate * days * assetCount;
  const invoicePrefix = billing?.invoicePrefix || 'INV';
  const displayInvoiceId = booking.id.startsWith(invoicePrefix)
    ? booking.id
    : `${invoicePrefix}-${booking.id.slice(0, 8).toUpperCase()}`;
  const taxAmount = booking.taxAmount || 0;
  const taxLabel = `${booking.taxName || billing?.taxName || 'GST'}${booking.taxRate ? ` (${booking.taxRate}%)` : ''}`;

  const invoiceHtml = `
    <div style="font-family: 'Inter', system-ui, sans-serif; color: #1a1c1a; line-height: 1.6; max-width: 800px; margin: 0 auto; padding: 40px; background-color: #fff;">
      <style>
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #efeeeb; padding-bottom: 20px; margin-bottom: 30px; }
        .logo { font-size: 28px; font-weight: 900; color: #735c00; letter-spacing: -0.5px; }
        .invoice-title { font-size: 32px; font-weight: 800; margin: 0; color: #1a1c1a; letter-spacing: -1px; }
        .meta { text-align: right; color: #5f5e5e; font-size: 14px; }
        .section { margin-bottom: 40px; }
        .section-title { font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; color: #735c00; border-bottom: 1px solid #efeeeb; padding-bottom: 8px; margin-bottom: 15px; font-weight: 800; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
        .info-block p { margin: 6px 0; }
        .info-label { font-size: 11px; color: #7f7663; text-transform: uppercase; letter-spacing: 1px; display: inline-block; width: 80px; }
        .info-value { font-weight: 600; font-size: 14px; color: #1a1c1a; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
        th, td { padding: 16px 12px; text-align: left; border-bottom: 1px solid #efeeeb; }
        th { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #7f7663; font-weight: 700; background: #faf9f6; }
        td.amount { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
        th.amount { text-align: right; }
        .totals { width: 320px; margin-left: auto; background: #faf9f6; padding: 24px; border-radius: 12px; }
        .total-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; color: #5f5e5e; }
        .total-row span:last-child { font-weight: 600; color: #1a1c1a; font-variant-numeric: tabular-nums; }
        .total-row.grand-total { font-weight: 800; font-size: 20px; color: #1a1c1a; border-top: 2px solid #d0c5af; padding-top: 16px; margin-top: 12px; }
        .total-row.grand-total span:last-child { color: #735c00; }
        .footer { text-align: center; margin-top: 60px; font-size: 13px; color: #7f7663; border-top: 1px solid #efeeeb; padding-top: 30px; }
      </style>

      <div class="header">
        <div>
          ${billing?.logoUrl ? `<img src="${escapeHtml(billing.logoUrl)}" alt="${escapeHtml(businessName)}" style="max-height: 44px; max-width: 160px; object-fit: contain; margin-bottom: 8px; display: block;" />` : ''}
          <div class="logo">${escapeHtml(businessName)}</div>
          <p style="margin-top: 4px; color: #5f5e5e; font-size: 13px; font-weight: 500;">Premium Rental Management</p>
          ${billing?.businessAddress ? `<p style="margin-top: 4px; color: #7f7663; font-size: 12px;">${escapeHtml(billing.businessAddress)}</p>` : ''}
          ${billing?.taxId ? `<p style="margin-top: 2px; color: #4d4635; font-size: 12px; font-weight: 700;">Tax ID / GSTIN: ${escapeHtml(billing.taxId)}</p>` : ''}
        </div>
        <div class="meta">
          <h1 class="invoice-title">INVOICE</h1>
          <p style="margin-top: 12px; font-weight: 700; color: #1a1c1a; font-size: 16px;">${escapeHtml(displayInvoiceId)}</p>
          <p>Generated: ${escapeHtml(new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }))}</p>
        </div>
      </div>

      <div class="grid section">
        <div class="info-block">
          <div class="section-title">Billed To</div>
          <p class="info-value" style="font-size: 18px; margin-bottom: 8px;">${escapeHtml(booking.customerName)}</p>
          <p style="color: #5f5e5e; font-size: 14px;">${escapeHtml(booking.customerEmail)}</p>
          <p style="color: #d4af37; font-size: 12px; font-weight: 700; text-transform: uppercase; margin-top: 8px; letter-spacing: 0.5px;">${escapeHtml(booking.customerTier || 'Standard')} Member</p>
        </div>
        <div class="info-block">
          <div class="section-title">Rental Logistics</div>
          <p><span class="info-label">Start</span> <span class="info-value">${escapeHtml(booking.startDate)}</span></p>
          <p><span class="info-label">End</span> <span class="info-value">${escapeHtml(booking.endDate)}</span></p>
          <p><span class="info-label">Method</span> <span class="info-value">${escapeHtml(booking.deliveryType)}</span></p>
          <p><span class="info-label">Status</span> <span class="info-value" style="color: #735c00;">${escapeHtml(booking.status)}</span></p>
        </div>
      </div>

      <div class="section">
        <div class="section-title">Reserved Assets</div>
        <table>
          <thead>
            <tr>
              <th>Item Description</th>
              <th style="width: 80px;">Qty</th>
              <th class="amount">Unit Rate</th>
            </tr>
          </thead>
          <tbody>
            ${
              booking.rentedAssets && booking.rentedAssets.length > 0
                ? booking.rentedAssets
                    .map(
                      (a) => `
                <tr>
                  <td class="info-value">${escapeHtml(a.name)}<br><span style="font-size: 11px; color: #7f7663; font-weight: 400; font-family: monospace;">${escapeHtml(a.id || '')}</span></td>
                  <td style="font-weight: 600;">1</td>
                  <td class="amount">${sym}${(a.rate ?? 0).toFixed(2)} / day</td>
                </tr>
              `,
                    )
                    .join('')
                : `
                <tr>
                  <td class="info-value">${escapeHtml(booking.assetName)}</td>
                  <td style="font-weight: 600;">1</td>
                  <td class="amount">-</td>
                </tr>
              `
            }
          </tbody>
        </table>
      </div>

      <div class="section">
        <div class="totals">
          ${
            booking.subtotal !== undefined
              ? `
            <div class="total-row">
              <span>Rental Subtotal</span>
              <span>${sym}${booking.subtotal.toFixed(2)}</span>
            </div>
          `
              : ''
          }
          ${
            booking.deliveryType === 'Delivery'
              ? `
            <div class="total-row">
              <span>Delivery Fee</span>
              <span>${sym}${resolvedDeliveryFee.toFixed(2)}</span>
            </div>
          `
              : ''
          }
          ${
            booking.insuranceType !== 'None'
              ? `
            <div class="total-row">
              <span>Protection (${escapeHtml(booking.insuranceType)})</span>
              <span>${sym}${insuranceCost.toFixed(2)}</span>
            </div>
          `
              : ''
          }
          ${
            (booking.discount || 0) > 0
              ? `
            <div class="total-row" style="color: #006837;">
              <span style="font-weight: 600;">Discount Applied</span>
              <span style="color: #006837;">-${sym}${(booking.discount || 0).toFixed(2)}</span>
            </div>
          `
              : ''
          }

          ${
            taxAmount > 0
              ? `
            <div class="total-row">
              <span>${escapeHtml(taxLabel)}</span>
              <span>${sym}${taxAmount.toFixed(2)}</span>
            </div>
          `
              : ''
          }

          ${
            ledger.lateFees > 0
              ? `
            <div class="total-row" style="color: #93000a;">
              <span>Late Fees</span>
              <span style="color: #93000a;">+${sym}${ledger.lateFees.toFixed(2)}</span>
            </div>
          `
              : ''
          }
          ${
            ledger.damageFees > 0
              ? `
            <div class="total-row" style="color: #93000a;">
              <span>Damage Fees</span>
              <span style="color: #93000a;">+${sym}${ledger.damageFees.toFixed(2)}</span>
            </div>
          `
              : ''
          }

          <div class="total-row grand-total">
            <span>Total Charges</span>
            <span>${sym}${ledger.totalCharged.toFixed(2)}</span>
          </div>

          <div style="margin-top: 24px; padding-top: 16px; border-top: 1px dashed #d0c5af;">
            ${
              ledger.paymentsCollected > 0
                ? `
              <div class="total-row">
                <span>Payments Collected</span>
                <span style="color: #006837;">-${sym}${ledger.paymentsCollected.toFixed(2)}</span>
              </div>
            `
                : ''
            }
            ${
              ledger.depositApplied > 0
                ? `
              <div class="total-row">
                <span>Deposit Applied</span>
                <span style="color: #3730a3;">-${sym}${ledger.depositApplied.toFixed(2)}</span>
              </div>
            `
                : ''
            }
            ${
              ledger.depositHeld > 0
                ? `
              <div class="total-row">
                <span>Deposit Held</span>
                <span>${sym}${ledger.depositHeld.toFixed(2)}</span>
              </div>
            `
                : ''
            }
            ${
              ledger.depositRefunded > 0
                ? `
              <div class="total-row">
                <span>Deposit Refunded</span>
                <span>-${sym}${ledger.depositRefunded.toFixed(2)}</span>
              </div>
            `
                : ''
            }
            ${
              ledger.depositHeld > 0 || ledger.depositBalance > 0
                ? `
              <div class="total-row">
                <span>Deposit Refundable</span>
                <span>${sym}${ledger.depositBalance.toFixed(2)}</span>
              </div>
            `
                : ''
            }
            <div class="total-row" style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #efeeeb;">
              <span style="font-weight: 700; color: #93000a;">Balance Due</span>
              <span style="font-weight: 800; color: #93000a; font-size: 16px;">${sym}${ledger.amountDue.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="footer">
        ${billing?.invoiceTerms ? `<p style="color: #4d4635; font-size: 12px; margin-bottom: 14px; font-style: italic;">${escapeHtml(billing.invoiceTerms)}</p>` : ''}
        <p style="font-weight: 600; color: #1a1c1a; margin-bottom: 4px;">Thank you for your business!</p>
        <p>For support, please contact us at <strong>${escapeHtml(SUPPORT_CONTACT.email)}</strong> or call <strong>${escapeHtml(SUPPORT_CONTACT.phone)}</strong>.</p>
      </div>
    </div>
  `;

  const opt = {
    margin: 0.5,
    filename: `Invoice-${booking.id}.pdf`,
    image: { type: 'jpeg' as const, quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' as const },
  };

  const { default: html2pdf } = await import('html2pdf.js');
  await html2pdf().set(opt).from(invoiceHtml).save();
}

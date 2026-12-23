import type { BillingSettings, Booking, PaymentLedgerSummary } from '@/types';
import { getBookingLedger } from '@/api/mappers';
import { DELIVERY_FEE, INSURANCE_RATES } from '@/constants';
import { computeGstSplit, formatStateWithCode } from '@/lib/domain';
import { formatCurrency, formatDate, getCurrencySymbol, getInclusiveRentalDays } from '@/lib/utils';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface InvoiceShopContact {
  phone?: string;
}

export interface BuildInvoiceHtmlInput {
  booking: Booking;
  businessName?: string;
  currency?: string;
  billing?: BillingSettings;
  ledgerOverride?: PaymentLedgerSummary;
  shopContact?: InvoiceShopContact;
  generatedDate?: Date | string;
}

/**
 * Builds compact, A4 single-page GST invoice HTML.
 * Strictly presentation-only: uses existing ledger/booking figures with zero money-maths changes.
 * Never prints asset UUIDs, never prints Rentive support email/phone, and never falls back to owner login email.
 */
export function buildInvoiceHtml(input: BuildInvoiceHtmlInput): string {
  const {
    booking,
    businessName = 'Rentive',
    currency = 'INR',
    billing,
    ledgerOverride,
    shopContact,
    generatedDate = new Date(),
  } = input;

  const ledger = ledgerOverride ?? booking.ledger ?? getBookingLedger(booking);
  const rawSym = getCurrencySymbol(currency);
  const fmt = (value: number) => escapeHtml(formatCurrency(value, rawSym));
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
  const gstSplit = computeGstSplit({
    taxAmount,
    taxRate: booking.taxRate,
    taxName: booking.taxName || billing?.taxName || 'GST',
    shopState: billing?.businessState,
    shopGstin: billing?.taxId,
    placeOfSupply: booking.placeOfSupply,
  });

  const sacCode = (billing?.sacCode || '').trim();
  const hasSac = Boolean(sacCode);
  const shopStateLabel = formatStateWithCode(billing?.businessState);
  const shopPhone = (shopContact?.phone || '').trim();
  const shopEmail = (billing?.businessEmail || '').trim(); // billing.businessEmail ONLY — never owner login email
  const shopGstin = (billing?.taxId || '').trim();

  const taxRegimeLabel =
    gstSplit.mode === 'intra'
      ? 'Intra-state Supply (CGST + SGST)'
      : gstSplit.mode === 'inter'
        ? 'Inter-state Supply (IGST)'
        : '';

  const footerContactParts = [
    shopPhone ? `Phone: ${escapeHtml(shopPhone)}` : '',
    shopEmail ? `Email: ${escapeHtml(shopEmail)}` : '',
  ].filter(Boolean);

  return `
    <div class="inv-root">
      <style>
        .inv-root {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          color: #1a1c1a;
          line-height: 1.4;
          width: 100%;
          box-sizing: border-box;
          background: #ffffff;
          font-size: 11px;
        }
        .inv-root * { box-sizing: border-box; }
        .inv-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          border-bottom: 2px solid #e6e2d8;
          padding-bottom: 12px;
          margin-bottom: 14px;
          gap: 16px;
        }
        .inv-brand {
          font-size: 20px;
          font-weight: 800;
          color: #735c00;
          letter-spacing: -0.4px;
          line-height: 1.15;
        }
        .inv-sub { margin: 2px 0 0; color: #5f5e5e; font-size: 10.5px; }
        .inv-gstin { margin: 3px 0 0; color: #3a3425; font-size: 10.5px; font-weight: 700; }
        .inv-meta { text-align: right; color: #5f5e5e; font-size: 10.5px; flex-shrink: 0; }
        .inv-title { font-size: 22px; font-weight: 800; margin: 0; color: #1a1c1a; letter-spacing: -0.5px; }
        .inv-id { margin: 4px 0 2px; font-weight: 700; color: #1a1c1a; font-size: 13px; font-family: monospace; }
        .inv-meta p { margin: 1px 0; }
        .inv-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          margin-bottom: 14px;
        }
        .inv-section-title {
          font-size: 9.5px;
          text-transform: uppercase;
          letter-spacing: 1.2px;
          color: #735c00;
          border-bottom: 1px solid #efeeeb;
          padding-bottom: 4px;
          margin-bottom: 6px;
          font-weight: 800;
        }
        .inv-info p { margin: 2.5px 0; font-size: 11px; }
        .inv-info-label {
          font-size: 9.5px;
          color: #7f7663;
          text-transform: uppercase;
          letter-spacing: 0.6px;
          display: inline-block;
          width: 92px;
          font-weight: 600;
        }
        .inv-info-value { font-weight: 600; color: #1a1c1a; }
        table.inv-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 14px;
        }
        .inv-table th, .inv-table td {
          padding: 7px 8px;
          text-align: left;
          border-bottom: 1px solid #efeeeb;
          vertical-align: top;
        }
        .inv-table tr { break-inside: avoid; page-break-inside: avoid; }
        .inv-table th {
          font-size: 9.5px;
          text-transform: uppercase;
          letter-spacing: 0.8px;
          color: #7f7663;
          font-weight: 700;
          background: #faf9f6;
          border-top: 1px solid #e6e2d8;
        }
        .inv-table td.num, .inv-table th.num {
          text-align: right;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .inv-sku {
          display: block;
          font-size: 9.5px;
          color: #7f7663;
          font-weight: 400;
          font-family: monospace;
          margin-top: 1px;
        }
        .inv-bottom {
          display: grid;
          grid-template-columns: 1fr 290px;
          gap: 18px;
          align-items: start;
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .inv-notes {
          background: #faf9f6;
          border: 1px solid #efeeeb;
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 10px;
          color: #5f5e5e;
        }
        .inv-notes p { margin: 0 0 6px; }
        .inv-notes p:last-child { margin-bottom: 0; }
        .inv-totals {
          background: #faf9f6;
          border: 1px solid #e6e2d8;
          border-radius: 8px;
          padding: 10px 14px;
        }
        .inv-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 2.5px 0;
          font-size: 10.5px;
          color: #5f5e5e;
        }
        .inv-row span:last-child {
          font-weight: 600;
          color: #1a1c1a;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .inv-row.grand {
          font-weight: 800;
          font-size: 13px;
          color: #1a1c1a;
          border-top: 1.5px solid #d0c5af;
          padding-top: 6px;
          margin-top: 5px;
        }
        .inv-row.grand span:last-child { color: #735c00; }
        .inv-settlement {
          margin-top: 7px;
          padding-top: 6px;
          border-top: 1px dashed #d0c5af;
        }
        .inv-row.due {
          margin-top: 5px;
          padding-top: 5px;
          border-top: 1px solid #e6e2d8;
          font-weight: 800;
          font-size: 12px;
          color: #93000a;
        }
        .inv-row.due span:last-child { color: #93000a; }
        .inv-footer {
          text-align: center;
          margin-top: 18px;
          padding-top: 10px;
          border-top: 1px solid #e6e2d8;
          font-size: 10px;
          color: #5f5e5e;
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .inv-footer p { margin: 2px 0; }
        .inv-footer-shop { font-weight: 700; color: #1a1c1a; font-size: 10.5px; }
        .inv-generated { margin-top: 6px !important; font-size: 9px; color: #94908a; }
      </style>

      <div class="inv-header">
        <div>
          ${billing?.logoUrl ? `<img src="${escapeHtml(billing.logoUrl)}" alt="${escapeHtml(businessName)}" style="max-height: 36px; max-width: 140px; object-fit: contain; margin-bottom: 5px; display: block;" />` : ''}
          <div class="inv-brand">${escapeHtml(businessName)}</div>
          ${billing?.businessAddress ? `<p class="inv-sub">${escapeHtml(billing.businessAddress)}</p>` : ''}
          ${shopStateLabel ? `<p class="inv-sub">State: ${escapeHtml(shopStateLabel)}</p>` : ''}
          ${shopGstin ? `<p class="inv-gstin">GSTIN: ${escapeHtml(shopGstin)}</p>` : ''}
        </div>
        <div class="inv-meta">
          <h1 class="inv-title">TAX INVOICE</h1>
          <p class="inv-id">${escapeHtml(displayInvoiceId)}</p>
          <p>Date: ${escapeHtml(formatDate(generatedDate))}</p>
          ${gstSplit.placeOfSupply ? `<p>Place of Supply: <strong>${escapeHtml(gstSplit.placeOfSupply.name)} (${escapeHtml(gstSplit.placeOfSupply.code)})</strong></p>` : ''}
        </div>
      </div>

      <div class="inv-grid">
        <div class="inv-info">
          <div class="inv-section-title">Billed To</div>
          <p class="inv-info-value" style="font-size: 13px; margin-bottom: 3px;">${escapeHtml(booking.customerName)}</p>
          ${booking.customerEmail ? `<p style="color: #5f5e5e;">${escapeHtml(booking.customerEmail)}</p>` : ''}
          ${booking.customerPhone ? `<p style="color: #5f5e5e;">${escapeHtml(booking.customerPhone)}</p>` : ''}
          <p style="color: #735c00; font-size: 9.5px; font-weight: 700; text-transform: uppercase; margin-top: 3px; letter-spacing: 0.4px;">${escapeHtml(booking.customerTier || 'Standard')} Member</p>
        </div>
        <div class="inv-info">
          <div class="inv-section-title">Rental Logistics</div>
          <p><span class="inv-info-label">Start Date</span> <span class="inv-info-value">${escapeHtml(booking.startDate)}</span></p>
          <p><span class="inv-info-label">End Date</span> <span class="inv-info-value">${escapeHtml(booking.endDate)} (${days} day${days === 1 ? '' : 's'})</span></p>
          <p><span class="inv-info-label">Fulfillment</span> <span class="inv-info-value">${escapeHtml(booking.deliveryType)}</span></p>
          <p><span class="inv-info-label">Status</span> <span class="inv-info-value" style="color: #735c00;">${escapeHtml(booking.status)}</span></p>
        </div>
      </div>

      <div>
        <div class="inv-section-title">Reserved Assets</div>
        <table class="inv-table">
          <thead>
            <tr>
              <th>Item Description</th>
              ${hasSac ? `<th style="width: 74px;">SAC</th>` : ''}
              <th class="num" style="width: 44px;">Qty</th>
              <th class="num" style="width: 48px;">Days</th>
              <th class="num" style="width: 90px;">Rate / Day</th>
              <th class="num" style="width: 90px;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${
              booking.rentedAssets && booking.rentedAssets.length > 0
                ? booking.rentedAssets
                    .map((a) => {
                      const rate = a.rate ?? 0;
                      const sku = (a.sku || '').trim();
                      return `
                <tr>
                  <td>
                    <span class="inv-info-value">${escapeHtml(a.name)}</span>
                    ${sku ? `<span class="inv-sku">${escapeHtml(sku)}</span>` : ''}
                  </td>
                  ${hasSac ? `<td style="font-family: monospace; font-size: 10px; color: #4d4635;">${escapeHtml(sacCode)}</td>` : ''}
                  <td class="num">1</td>
                  <td class="num">${days}</td>
                  <td class="num">${fmt(rate)}</td>
                  <td class="num"><strong>${fmt(rate * days)}</strong></td>
                </tr>
              `;
                    })
                    .join('')
                : `
                <tr>
                  <td><span class="inv-info-value">${escapeHtml(booking.assetName)}</span></td>
                  ${hasSac ? `<td style="font-family: monospace; font-size: 10px; color: #4d4635;">${escapeHtml(sacCode)}</td>` : ''}
                  <td class="num">1</td>
                  <td class="num">${days}</td>
                  <td class="num">-</td>
                  <td class="num">-</td>
                </tr>
              `
            }
          </tbody>
        </table>
      </div>

      <div class="inv-bottom">
        <div class="inv-notes">
          <div class="inv-section-title" style="margin-bottom: 5px;">Tax &amp; Terms</div>
          ${taxRegimeLabel ? `<p><strong>Tax Regime:</strong> ${escapeHtml(taxRegimeLabel)}</p>` : ''}
          ${gstSplit.placeOfSupply ? `<p><strong>Place of Supply:</strong> ${escapeHtml(gstSplit.placeOfSupply.name)} (${escapeHtml(gstSplit.placeOfSupply.code)})</p>` : ''}
          ${hasSac ? `<p><strong>SAC:</strong> ${escapeHtml(sacCode)}</p>` : ''}
          ${billing?.invoiceTerms ? `<p style="font-style: italic; color: #4d4635; margin-top: 6px;">${escapeHtml(billing.invoiceTerms)}</p>` : ''}
        </div>

        <div class="inv-totals">
          ${
            booking.subtotal !== undefined
              ? `
            <div class="inv-row">
              <span>Rental Subtotal</span>
              <span>${fmt(booking.subtotal)}</span>
            </div>
          `
              : ''
          }
          ${
            booking.deliveryType === 'Delivery'
              ? `
            <div class="inv-row">
              <span>Delivery Fee</span>
              <span>${fmt(resolvedDeliveryFee)}</span>
            </div>
          `
              : ''
          }
          ${
            booking.insuranceType !== 'None'
              ? `
            <div class="inv-row">
              <span>Protection (${escapeHtml(booking.insuranceType)})</span>
              <span>${fmt(insuranceCost)}</span>
            </div>
          `
              : ''
          }
          ${
            (booking.discount || 0) > 0
              ? `
            <div class="inv-row">
              <span style="color: #006837; font-weight: 600;">Discount Applied</span>
              <span style="color: #006837;">-${fmt(booking.discount || 0)}</span>
            </div>
          `
              : ''
          }

          ${gstSplit.lines
            .map(
              (line) => `
            <div class="inv-row">
              <span>${escapeHtml(line.label)}</span>
              <span>${fmt(line.amount)}</span>
            </div>
          `,
            )
            .join('')}

          ${
            ledger.lateFees > 0
              ? `
            <div class="inv-row">
              <span style="color: #93000a;">Late Fees</span>
              <span style="color: #93000a;">+${fmt(ledger.lateFees)}</span>
            </div>
          `
              : ''
          }
          ${
            ledger.damageFees > 0
              ? `
            <div class="inv-row">
              <span style="color: #93000a;">Damage Fees</span>
              <span style="color: #93000a;">+${fmt(ledger.damageFees)}</span>
            </div>
          `
              : ''
          }

          <div class="inv-row grand">
            <span>Total Charges</span>
            <span>${fmt(ledger.totalCharged)}</span>
          </div>

          <div class="inv-settlement">
            ${
              ledger.paymentsCollected > 0
                ? `
              <div class="inv-row">
                <span>Payments Collected</span>
                <span style="color: #006837;">-${fmt(ledger.paymentsCollected)}</span>
              </div>
            `
                : ''
            }
            ${
              ledger.depositApplied > 0
                ? `
              <div class="inv-row">
                <span>Deposit Applied</span>
                <span style="color: #3730a3;">-${fmt(ledger.depositApplied)}</span>
              </div>
            `
                : ''
            }
            ${
              ledger.depositHeld > 0
                ? `
              <div class="inv-row">
                <span>Deposit Held</span>
                <span>${fmt(ledger.depositHeld)}</span>
              </div>
            `
                : ''
            }
            ${
              ledger.depositRefunded > 0
                ? `
              <div class="inv-row">
                <span>Deposit Refunded</span>
                <span>-${fmt(ledger.depositRefunded)}</span>
              </div>
            `
                : ''
            }
            ${
              ledger.depositHeld > 0 || ledger.depositBalance > 0
                ? `
              <div class="inv-row">
                <span>Deposit Refundable</span>
                <span>${fmt(ledger.depositBalance)}</span>
              </div>
            `
                : ''
            }
            <div class="inv-row due">
              <span>Balance Due</span>
              <span>${fmt(ledger.amountDue)}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="inv-footer">
        <p class="inv-footer-shop">${escapeHtml(businessName)}</p>
        ${footerContactParts.length > 0 ? `<p>${footerContactParts.join(' &middot; ')}</p>` : ''}
        ${shopGstin ? `<p>GSTIN: <strong>${escapeHtml(shopGstin)}</strong></p>` : ''}
        <p class="inv-generated">Generated by Rentive</p>
      </div>
    </div>
  `;
}

export async function downloadInvoice(
  booking: Booking,
  businessName = 'Rentive',
  currency = 'INR',
  billing?: BillingSettings,
  ledgerOverride?: PaymentLedgerSummary,
  shopContact?: InvoiceShopContact,
): Promise<void> {
  const invoiceHtml = buildInvoiceHtml({
    booking,
    businessName,
    currency,
    billing,
    ledgerOverride,
    shopContact,
  });

  const opt = {
    margin: [0.35, 0.35, 0.35, 0.35] as [number, number, number, number],
    filename: `Invoice-${booking.id}.pdf`,
    image: { type: 'jpeg' as const, quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' as const },
    pagebreak: { mode: ['css', 'legacy'] },
  };

  const { default: html2pdf } = await import('html2pdf.js');
  await html2pdf().set(opt).from(invoiceHtml).save();
}

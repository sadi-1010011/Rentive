import html2pdf from 'html2pdf.js';
import type { Booking } from '@/types';
import { getCurrencySymbol } from '@/lib/utils';

export const downloadInvoice = (booking: Booking, businessName = 'Rentive', currency = 'INR') => {
  const sym = getCurrencySymbol(currency);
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
          <div class="logo">${businessName}</div>
          <p style="margin-top: 4px; color: #5f5e5e; font-size: 13px; font-weight: 500;">Premium Rental Management</p>
        </div>
        <div class="meta">
          <h1 class="invoice-title">INVOICE</h1>
          <p style="margin-top: 12px; font-weight: 700; color: #1a1c1a; font-size: 16px;">${booking.id}</p>
          <p>Generated: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
      </div>

      <div class="grid section">
        <div class="info-block">
          <div class="section-title">Billed To</div>
          <p class="info-value" style="font-size: 18px; margin-bottom: 8px;">${booking.customerName}</p>
          <p style="color: #5f5e5e; font-size: 14px;">${booking.customerEmail}</p>
          <p style="color: #d4af37; font-size: 12px; font-weight: 700; text-transform: uppercase; margin-top: 8px; letter-spacing: 0.5px;">${booking.customerTier || 'Standard'} Member</p>
        </div>
        <div class="info-block">
          <div class="section-title">Rental Logistics</div>
          <p><span class="info-label">Start</span> <span class="info-value">${booking.startDate}</span></p>
          <p><span class="info-label">End</span> <span class="info-value">${booking.endDate}</span></p>
          <p><span class="info-label">Method</span> <span class="info-value">${booking.deliveryType}</span></p>
          <p><span class="info-label">Status</span> <span class="info-value" style="color: #735c00;">${booking.status}</span></p>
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
                  <td class="info-value">${a.name}<br><span style="font-size: 11px; color: #7f7663; font-weight: 400; font-family: monospace;">${a.id}</span></td>
                  <td style="font-weight: 600;">1</td>
                  <td class="amount">${sym}${a.rate?.toFixed(2) || '0.00'} / day</td>
                </tr>
              `,
                    )
                    .join('')
                : `
                <tr>
                  <td class="info-value">${booking.assetName}</td>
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
              <span>${sym}50.00</span>
            </div>
          `
              : ''
          }
          ${
            booking.insuranceType !== 'None'
              ? `
            <div class="total-row">
              <span>Protection (${booking.insuranceType})</span>
              <span>${sym}${(() => {
                const s = new Date(booking.startDate).getTime();
                const e = new Date(booking.endDate).getTime();
                const days =
                  !isNaN(s) && !isNaN(e) ? Math.max(1, Math.round((e - s) / 86400000) + 1) : 1;
                const assetCount = booking.rentedAssets?.length || 1;
                return (
                  booking.insuranceType === 'Premium'
                    ? 25 * days * assetCount
                    : 10 * days * assetCount
                ).toFixed(2);
              })()}</span>
            </div>
          `
              : ''
          }
          ${
            (booking.discount || 0) > 0
              ? `
            <div class="total-row" style="color: #006837;">
              <span style="font-weight: 600;">Discount Applied</span>
              <span style="color: #006837;">-${sym}${booking.discount?.toFixed(2)}</span>
            </div>
          `
              : ''
          }
          
          <div class="total-row grand-total">
            <span>Total Invoice</span>
            <span>${sym}${booking.total.toFixed(2)}</span>
          </div>

          ${
            booking.advancePaid || booking.securityDeposit
              ? `
            <div style="margin-top: 24px; padding-top: 16px; border-top: 1px dashed #d0c5af;">
              ${
                (booking.advancePaid || 0) > 0
                  ? `
                <div class="total-row">
                  <span>Advance Paid Upfront</span>
                  <span style="color: #006837;">-${sym}${booking.advancePaid?.toFixed(2)}</span>
                </div>
              `
                  : ''
              }
              ${
                (booking.securityDeposit || 0) > 0
                  ? `
                <div class="total-row">
                  <span>Refundable Deposit</span>
                  <span>${sym}${booking.securityDeposit?.toFixed(2)}</span>
                </div>
              `
                  : ''
              }
              <div class="total-row" style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #efeeeb;">
                <span style="font-weight: 700; color: #93000a;">Balance Rent Pending</span>
                <span style="font-weight: 800; color: #93000a; font-size: 16px;">${sym}${Math.max(0, booking.total - (booking.advancePaid || 0)).toFixed(2)}</span>
              </div>
            </div>
          `
              : ''
          }
        </div>
      </div>

      <div class="footer">
        <p style="font-weight: 600; color: #1a1c1a; margin-bottom: 4px;">Thank you for your business!</p>
        <p>For support, please contact us at <strong>billing@rentive.com</strong> or call <strong>+1 (800) 555-RENT</strong>.</p>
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

  html2pdf().set(opt).from(invoiceHtml).save();
};

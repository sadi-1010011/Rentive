import type { BillingSettings, Booking, PaymentLedgerSummary } from '@/types';
import { getBookingLedger } from '@/api/mappers';
import { DELIVERY_FEE, INSURANCE_RATES } from '@/constants';
import {
  calculateBillableDuration,
  computeGstSplit,
  formatShopDateTime,
  formatStateWithCode,
  resolveSnapshotShopField,
  resolveSnapshotShopState,
} from '@/lib/domain';
import { formatCurrency, formatDate, getCurrencySymbol } from '@/lib/utils';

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

export interface InvoicePdfFontBundle {
  regularBase64: string;
  boldBase64: string;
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

export interface GenerateInvoicePdfInput extends BuildInvoiceHtmlInput {
  /** Optional preloaded Base64 TTF fonts (used by Node tests or custom callers). */
  fonts?: InvoicePdfFontBundle;
}

interface ResolvedInvoiceViewModel {
  displayInvoiceId: string;
  invoiceDateLabel: string;
  pickupLabel: string;
  returnLabel: string;
  days: number;
  resolvedDeliveryFee: number;
  insuranceCost: number;
  taxAmount: number;
  taxRegimeLabel: string;
  taxPricingNote: string;
  sacCode: string;
  hasSac: boolean;
  shopStateLabel: string;
  shopName: string;
  shopAddress: string;
  shopPhone: string;
  shopEmail: string;
  shopGstin: string;
  gstSplit: ReturnType<typeof computeGstSplit>;
  ledger: PaymentLedgerSummary;
  rawSym: string;
  fmt: (value: number) => string;
  footerContactParts: string[];
}

function resolveInvoiceViewModel(input: BuildInvoiceHtmlInput): ResolvedInvoiceViewModel {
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
  const fmt = (value: number) => formatCurrency(value, rawSym);
  const pickupIso = booking.pickupAt || booking.rawStartDate || booking.startDate;
  const returnIso = booking.returnAt || booking.rawEndDate || booking.endDate;
  const pickupLabel = formatShopDateTime(pickupIso, booking.bookingTimezone);
  const returnLabel = formatShopDateTime(returnIso, booking.bookingTimezone);
  const days =
    booking.pricingDaysSnapshot && booking.pricingDaysSnapshot >= 1
      ? booking.pricingDaysSnapshot
      : calculateBillableDuration(pickupIso, returnIso).billableDays;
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
  // Snapshot rule: once a booking has taxType or shopState persisted, live billing.businessState /
  // billing.taxId MUST NOT rewrite the historical tax regime or displayed supplier state.
  const effectiveShopState = resolveSnapshotShopState(
    booking.shopState,
    booking.taxType,
    billing?.businessState,
  );
  const gstSplit = computeGstSplit({
    taxAmount,
    taxRate: booking.taxRate,
    taxName: booking.taxName || billing?.taxName || 'GST',
    taxType: booking.taxType,
    shopState: effectiveShopState,
    shopGstin: booking.taxType || booking.shopState ? null : billing?.taxId,
    placeOfSupply: booking.placeOfSupply,
  });

  const sacCode = (billing?.sacCode || '').trim();
  const hasSac = Boolean(sacCode);
  const shopName =
    resolveSnapshotShopField(booking.shopName, booking.taxType, businessName) || 'Rentive';
  const shopAddress = resolveSnapshotShopField(
    booking.shopAddress,
    booking.taxType,
    billing?.businessAddress,
  );
  const shopStateLabel = formatStateWithCode(effectiveShopState);
  const shopPhone = (shopContact?.phone || '').trim();
  const shopEmail = (billing?.businessEmail || '').trim(); // billing.businessEmail ONLY — never owner login email
  const shopGstin = resolveSnapshotShopField(
    booking.shopGstin,
    booking.taxType,
    billing?.taxId,
  );

  const taxRegimeLabel =
    gstSplit.mode === 'intra'
      ? 'Intra-state Supply (CGST + SGST)'
      : gstSplit.mode === 'inter'
        ? 'Inter-state Supply (IGST)'
        : '';

  // Rentive adds tax strictly on top of pre-tax total (subtotal + delivery + protection - discount).
  const taxPricingNote =
    booking.taxMode === 'inclusive'
      ? 'Prices are GST-inclusive.'
      : 'Prices are GST-exclusive (tax added on top of rental subtotal, delivery, and protection, net of discount).';

  const footerContactParts = [
    shopPhone ? `Phone: ${shopPhone}` : '',
    shopEmail ? `Email: ${shopEmail}` : '',
  ].filter(Boolean);

  return {
    displayInvoiceId,
    invoiceDateLabel: formatDate(generatedDate),
    pickupLabel,
    returnLabel,
    days,
    resolvedDeliveryFee,
    insuranceCost,
    taxAmount,
    taxRegimeLabel,
    taxPricingNote,
    sacCode,
    hasSac,
    shopStateLabel,
    shopName,
    shopAddress,
    shopPhone,
    shopEmail,
    shopGstin,
    gstSplit,
    ledger,
    rawSym,
    fmt,
    footerContactParts,
  };
}

let cachedFontBundlePromise: Promise<InvoicePdfFontBundle> | null = null;

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function fetchFontBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load invoice font from ${url} (${response.status})`);
  }
  const buffer = await response.arrayBuffer();
  return uint8ToBase64(new Uint8Array(buffer));
}

async function loadBrowserFontBundle(): Promise<InvoicePdfFontBundle> {
  if (!cachedFontBundlePromise) {
    cachedFontBundlePromise = Promise.all([
      fetchFontBase64('/fonts/NotoSans-Regular.ttf'),
      fetchFontBase64('/fonts/NotoSans-Bold.ttf'),
    ]).then(([regularBase64, boldBase64]) => ({ regularBase64, boldBase64 }));
  }
  try {
    return await cachedFontBundlePromise;
  } catch (err) {
    cachedFontBundlePromise = null;
    throw err;
  }
}

const FONT_FAMILY = 'NotoSans';

/**
 * Generates a crisp, true-vector A4 PDF invoice using jsPDF + embedded OFL Noto Sans
 * (full Indian Rupee ₹ U+20B9 glyph coverage + real selectable/extractable text).
 * Zero html2canvas rasterization -> zero word-spacing collapse, zero date clipping.
 */
export async function generateInvoicePdf(input: GenerateInvoicePdfInput) {
  const { booking, billing } = input;
  const vm = resolveInvoiceViewModel(input);
  const { jsPDF } = await import('jspdf');
  const fonts = input.fonts ?? (await loadBrowserFontBundle());

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  doc.addFileToVFS('NotoSans-Regular.ttf', fonts.regularBase64);
  doc.addFont('NotoSans-Regular.ttf', FONT_FAMILY, 'normal');
  doc.addFileToVFS('NotoSans-Bold.ttf', fonts.boldBase64);
  doc.addFont('NotoSans-Bold.ttf', FONT_FAMILY, 'bold');

  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const pageHeight = doc.internal.pageSize.getHeight(); // 297
  const marginX = 12;
  const rightX = pageWidth - marginX;
  const contentWidth = rightX - marginX; // 186

  const COLORS = {
    ink: [28, 25, 23] as const, // #1C1917
    body: [68, 64, 60] as const, // #44403C
    muted: [87, 83, 78] as const, // #57534E
    faint: [107, 102, 95] as const, // #6B665F
    subtle: [138, 129, 117] as const, // #8A8175
    brand: [67, 56, 202] as const, // #4338CA (v2 brand-text)
    accent: [138, 90, 0] as const, // #8A5A00 (v2 signature brass)
    border: [231, 226, 216] as const, // #E7E2D8
    borderLight: [241, 238, 231] as const, // #F1EEE7
    borderStrong: [216, 210, 199] as const, // #D8D2C7
    surfaceTint: [251, 250, 247] as const, // #FBFAF7
    success: [19, 115, 51] as const, // #137333
    indigo: [67, 56, 202] as const, // #4338CA
    danger: [180, 35, 24] as const, // #B42318
  };

  const setColor = (c: readonly [number, number, number]) => doc.setTextColor(c[0], c[1], c[2]);
  const setDraw = (c: readonly [number, number, number]) => doc.setDrawColor(c[0], c[1], c[2]);
  const setFill = (c: readonly [number, number, number]) => doc.setFillColor(c[0], c[1], c[2]);

  const items =
    booking.rentedAssets && booking.rentedAssets.length > 0
      ? booking.rentedAssets
      : [{ name: booking.assetName, sku: undefined, rate: undefined }];
  const compact = items.length >= 6;
  const footerReservedHeight = 20;

  let y = 13;

  // ── Header ──────────────────────────────────────────────────────────────────
  const leftMaxW = 104;
  let leftY = y;

  doc.setFont(FONT_FAMILY, 'bold');
  doc.setFontSize(15.5);
  setColor(COLORS.brand);
  const brandLines = doc.splitTextToSize(vm.shopName, leftMaxW) as string[];
  doc.text(brandLines, marginX, leftY + 4);
  leftY += brandLines.length * 5.6 + 1.5;

  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(8.2);
  setColor(COLORS.muted);
  if (vm.shopAddress) {
    const addrLines = doc.splitTextToSize(vm.shopAddress, leftMaxW) as string[];
    doc.text(addrLines, marginX, leftY + 2.8);
    leftY += addrLines.length * 3.8 + 0.5;
  }
  if (vm.shopStateLabel) {
    doc.text(`State: ${vm.shopStateLabel}`, marginX, leftY + 2.8);
    leftY += 4.0;
  }
  if (vm.shopGstin) {
    doc.setFont(FONT_FAMILY, 'bold');
    doc.setFontSize(8.4);
    setColor(COLORS.body);
    doc.text(`GSTIN: ${vm.shopGstin}`, marginX, leftY + 2.8);
    leftY += 4.2;
  }

  let rightY = y;
  doc.setFont(FONT_FAMILY, 'bold');
  doc.setFontSize(16.5);
  setColor(COLORS.ink);
  doc.text('TAX INVOICE', rightX, rightY + 4.2, { align: 'right' });
  rightY += 7.2;

  doc.setFont(FONT_FAMILY, 'bold');
  doc.setFontSize(9.5);
  setColor(COLORS.ink);
  doc.text(vm.displayInvoiceId, rightX, rightY + 2.8, { align: 'right' });
  rightY += 4.8;

  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(8.4);
  setColor(COLORS.muted);
  doc.text(`Date: ${vm.invoiceDateLabel}`, rightX, rightY + 2.8, { align: 'right' });
  rightY += 4.2;

  if (vm.gstSplit.placeOfSupply) {
    doc.text(
      `Place of Supply: ${vm.gstSplit.placeOfSupply.name} (${vm.gstSplit.placeOfSupply.code})`,
      rightX,
      rightY + 2.8,
      { align: 'right' },
    );
    rightY += 4.2;
  }

  y = Math.max(leftY, rightY) + 3.5;
  setDraw(COLORS.border);
  doc.setLineWidth(0.6);
  doc.line(marginX, y, rightX, y);
  y += compact ? 5 : 7;

  // ── Billed To & Rental Logistics ────────────────────────────────────────────
  const colGap = 10;
  const colW = (contentWidth - colGap) / 2; // 88mm each
  const rightColX = marginX + colW + colGap;

  const drawSectionHeading = (title: string, x: number, yy: number, width: number) => {
    doc.setFont(FONT_FAMILY, 'bold');
    doc.setFontSize(7.5);
    setColor(COLORS.brand);
    doc.text(title.toUpperCase(), x, yy + 2.5);
    setDraw(COLORS.borderLight);
    doc.setLineWidth(0.3);
    doc.line(x, yy + 3.9, x + width, yy + 3.9);
  };

  drawSectionHeading('Billed To', marginX, y, colW);
  drawSectionHeading('Rental Logistics', rightColX, y, colW);

  let infoLeftY = y + 6.5;
  doc.setFont(FONT_FAMILY, 'bold');
  doc.setFontSize(10);
  setColor(COLORS.ink);
  const custNameLines = doc.splitTextToSize(booking.customerName || 'Customer', colW) as string[];
  doc.text(custNameLines, marginX, infoLeftY + 2.6);
  infoLeftY += custNameLines.length * 4.4 + 0.5;

  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(8.3);
  setColor(COLORS.muted);
  if (booking.customerEmail) {
    const emailLines = doc.splitTextToSize(booking.customerEmail, colW) as string[];
    doc.text(emailLines, marginX, infoLeftY + 2.5);
    infoLeftY += emailLines.length * 3.8;
  }
  if (booking.customerPhone) {
    doc.text(booking.customerPhone, marginX, infoLeftY + 2.5);
    infoLeftY += 4.0;
  }
  doc.setFont(FONT_FAMILY, 'bold');
  doc.setFontSize(7.4);
  setColor(booking.customerTier === 'VIP Gold' ? COLORS.accent : COLORS.brand);
  doc.text(`${(booking.customerTier || 'Standard').toUpperCase()} MEMBER`, marginX, infoLeftY + 2.5);
  infoLeftY += 4.0;

  let infoRightY = y + 6.5;
  const labelW = 27;
  const valueX = rightColX + labelW;
  const valueMaxW = colW - labelW;

  const drawMetaRow = (
    label: string,
    value: string,
    valueColor: readonly [number, number, number] = COLORS.ink,
  ) => {
    doc.setFont(FONT_FAMILY, 'bold');
    doc.setFontSize(7.3);
    setColor(COLORS.faint);
    doc.text(label.toUpperCase(), rightColX, infoRightY + 2.6);

    doc.setFont(FONT_FAMILY, 'bold');
    doc.setFontSize(8.5);
    setColor(valueColor);
    const wrapped = doc.splitTextToSize(value, valueMaxW) as string[];
    doc.text(wrapped, valueX, infoRightY + 2.6);
    infoRightY += Math.max(4.4, wrapped.length * 3.9 + 0.5);
  };

  drawMetaRow('Pickup', vm.pickupLabel);
  drawMetaRow('Return', `${vm.returnLabel} (${vm.days} day${vm.days === 1 ? '' : 's'})`);
  drawMetaRow('Fulfillment', booking.deliveryType || 'Pickup');
  drawMetaRow('Status', booking.status, COLORS.brand);

  y = Math.max(infoLeftY, infoRightY) + (compact ? 4 : 6);

  // ── Reserved Assets Table ───────────────────────────────────────────────────
  drawSectionHeading('Reserved Assets', marginX, y, contentWidth);
  y += 5.5;

  const colSpec = vm.hasSac
    ? {
        descX: marginX + 2,
        descW: 92,
        sacX: marginX + 96,
        qtyRight: marginX + 124,
        daysRight: marginX + 139,
        rateRight: marginX + 162,
        amtRight: rightX - 2,
      }
    : {
        descX: marginX + 2,
        descW: 108,
        sacX: 0,
        qtyRight: marginX + 124,
        daysRight: marginX + 139,
        rateRight: marginX + 162,
        amtRight: rightX - 2,
      };

  const drawTableHeader = (yy: number) => {
    setFill(COLORS.surfaceTint);
    setDraw(COLORS.border);
    doc.setLineWidth(0.3);
    doc.rect(marginX, yy, contentWidth, 6.8, 'F');
    doc.line(marginX, yy, rightX, yy);
    doc.line(marginX, yy + 6.8, rightX, yy + 6.8);

    doc.setFont(FONT_FAMILY, 'bold');
    doc.setFontSize(7.2);
    setColor(COLORS.faint);
    doc.text('ITEM DESCRIPTION', colSpec.descX, yy + 4.4);
    if (vm.hasSac) doc.text('SAC', colSpec.sacX, yy + 4.4);
    doc.text('QTY', colSpec.qtyRight, yy + 4.4, { align: 'right' });
    doc.text('DAYS', colSpec.daysRight, yy + 4.4, { align: 'right' });
    doc.text('RATE / DAY', colSpec.rateRight, yy + 4.4, { align: 'right' });
    doc.text('AMOUNT', colSpec.amtRight, yy + 4.4, { align: 'right' });
    return yy + 6.8;
  };

  y = drawTableHeader(y);

  const rowPadY = compact ? 1.9 : 2.6;
  const maxBodyY = pageHeight - footerReservedHeight - 10;

  for (const item of items) {
    const sku = (item.sku || '').trim();
    const rate = typeof item.rate === 'number' ? item.rate : null;
    doc.setFont(FONT_FAMILY, 'bold');
    doc.setFontSize(8.4);
    const nameLines = doc.splitTextToSize(item.name || 'Asset', colSpec.descW) as string[];
    const rowH = rowPadY * 2 + nameLines.length * 3.7 + (sku ? 3.2 : 0);

    if (y + rowH > maxBodyY) {
      doc.addPage();
      y = 14;
      y = drawTableHeader(y);
    }

    const textY = y + rowPadY + 2.6;
    doc.setFont(FONT_FAMILY, 'bold');
    doc.setFontSize(8.4);
    setColor(COLORS.ink);
    doc.text(nameLines, colSpec.descX, textY);

    if (sku) {
      doc.setFont(FONT_FAMILY, 'normal');
      doc.setFontSize(7.2);
      setColor(COLORS.faint);
      doc.text(sku, colSpec.descX, textY + nameLines.length * 3.7 + 0.1);
    }

    doc.setFont(FONT_FAMILY, 'normal');
    doc.setFontSize(8.2);
    setColor(COLORS.body);
    if (vm.hasSac) {
      doc.text(vm.sacCode, colSpec.sacX, textY);
    }
    doc.text('1', colSpec.qtyRight, textY, { align: 'right' });
    doc.text(String(vm.days), colSpec.daysRight, textY, { align: 'right' });
    doc.text(rate !== null ? vm.fmt(rate) : '-', colSpec.rateRight, textY, { align: 'right' });

    doc.setFont(FONT_FAMILY, 'bold');
    setColor(COLORS.ink);
    doc.text(rate !== null ? vm.fmt(rate * vm.days) : '-', colSpec.amtRight, textY, {
      align: 'right',
    });

    y += rowH;
    setDraw(COLORS.borderLight);
    doc.setLineWidth(0.25);
    doc.line(marginX, y, rightX, y);
  }

  y += compact ? 5 : 7;

  // ── Bottom Two-Column Section: Tax & Terms + Totals Box ─────────────────────
  const totalLinesList: Array<{
    label: string;
    value: string;
    color?: readonly [number, number, number];
    bold?: boolean;
    dividerTop?: boolean;
    dashedTop?: boolean;
    fontSize?: number;
  }> = [];

  if (booking.subtotal !== undefined) {
    totalLinesList.push({ label: 'Rental Subtotal', value: vm.fmt(booking.subtotal) });
  }
  if (booking.deliveryType === 'Delivery') {
    totalLinesList.push({ label: 'Delivery Fee', value: vm.fmt(vm.resolvedDeliveryFee) });
  }
  if (booking.insuranceType !== 'None') {
    totalLinesList.push({
      label: `Protection (${booking.insuranceType})`,
      value: vm.fmt(vm.insuranceCost),
    });
  }
  if ((booking.discount || 0) > 0) {
    totalLinesList.push({
      label: 'Discount Applied',
      value: `-${vm.fmt(booking.discount || 0)}`,
      color: COLORS.success,
      bold: true,
    });
  }
  for (const line of vm.gstSplit.lines) {
    totalLinesList.push({
      label: line.label,
      value: vm.fmt(line.amount),
    });
  }
  if (vm.ledger.lateFees > 0) {
    totalLinesList.push({
      label: 'Late Fees',
      value: `+${vm.fmt(vm.ledger.lateFees)}`,
      color: COLORS.danger,
    });
  }
  if (vm.ledger.damageFees > 0) {
    totalLinesList.push({
      label: 'Damage Fees',
      value: `+${vm.fmt(vm.ledger.damageFees)}`,
      color: COLORS.danger,
    });
  }
  totalLinesList.push({
    label: 'Total Charges',
    value: vm.fmt(vm.ledger.totalCharged),
    color: COLORS.brand,
    bold: true,
    dividerTop: true,
    fontSize: 9.8,
  });
  let firstSettlement = true;
  const pushSettlement = (entry: (typeof totalLinesList)[number]) => {
    totalLinesList.push(firstSettlement ? { ...entry, dashedTop: true } : entry);
    firstSettlement = false;
  };
  if (vm.ledger.paymentsCollected > 0) {
    pushSettlement({
      label: 'Payments Collected',
      value: `-${vm.fmt(vm.ledger.paymentsCollected)}`,
      color: COLORS.success,
    });
  }
  if (vm.ledger.depositApplied > 0) {
    pushSettlement({
      label: 'Deposit Applied',
      value: `-${vm.fmt(vm.ledger.depositApplied)}`,
      color: COLORS.indigo,
    });
  }
  if (vm.ledger.depositHeld > 0) {
    pushSettlement({
      label: 'Deposit Held',
      value: vm.fmt(vm.ledger.depositHeld),
    });
  }
  if (vm.ledger.depositRefunded > 0) {
    pushSettlement({
      label: 'Deposit Refunded',
      value: `-${vm.fmt(vm.ledger.depositRefunded)}`,
    });
  }
  if (vm.ledger.depositHeld > 0 || vm.ledger.depositBalance > 0) {
    pushSettlement({
      label: 'Deposit Refundable',
      value: vm.fmt(vm.ledger.depositBalance),
    });
  }
  totalLinesList.push({
    label: 'Balance Due',
    value: vm.fmt(vm.ledger.amountDue),
    color: COLORS.danger,
    bold: true,
    dividerTop: true,
    dashedTop: firstSettlement,
    fontSize: 9.4,
  });

  const totalsBoxW = 86;
  const notesBoxW = contentWidth - totalsBoxW - 8; // 92mm
  const totalsBoxX = rightX - totalsBoxW;

  const rowStep = compact ? 4.4 : 4.9;
  const totalsBoxH =
    8 +
    totalLinesList.reduce((acc, row) => acc + rowStep + (row.dividerTop || row.dashedTop ? 2.6 : 0), 0);

  // Estimate Tax & Terms box height
  const notesPad = 4;
  const notesInnerW = notesBoxW - notesPad * 2;
  const noteBlocks: Array<{ bold?: string; text: string; italic?: boolean }> = [];
  if (vm.taxRegimeLabel) {
    noteBlocks.push({ bold: 'Tax Regime: ', text: vm.taxRegimeLabel });
  }
  if (vm.shopStateLabel) {
    noteBlocks.push({ bold: 'Supplier State: ', text: vm.shopStateLabel });
  }
  if (vm.gstSplit.placeOfSupply) {
    noteBlocks.push({
      bold: 'Place of Supply: ',
      text: `${vm.gstSplit.placeOfSupply.name} (${vm.gstSplit.placeOfSupply.code})`,
    });
  }
  if (vm.hasSac) {
    noteBlocks.push({ bold: 'SAC: ', text: vm.sacCode });
  }
  noteBlocks.push({ bold: 'Pricing Basis: ', text: vm.taxPricingNote });
  if (billing?.invoiceTerms) {
    noteBlocks.push({ text: billing.invoiceTerms, italic: true });
  }

  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(7.8);
  const measuredNoteLines = noteBlocks.map((b) =>
    doc.splitTextToSize(`${b.bold ?? ''}${b.text}`, notesInnerW) as string[],
  );
  const notesBoxH = Math.max(
    totalsBoxH,
    12 + measuredNoteLines.reduce((acc, lines) => acc + lines.length * 3.55 + 1.5, 0),
  );

  const bottomBlockH = Math.max(totalsBoxH, notesBoxH);
  if (y + bottomBlockH + footerReservedHeight > pageHeight - 8) {
    doc.addPage();
    y = 14;
  }

  // Draw Tax & Terms box
  setFill(COLORS.surfaceTint);
  setDraw(COLORS.borderLight);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, notesBoxW, bottomBlockH, 2, 2, 'FD');

  drawSectionHeading('Tax & Terms', marginX + notesPad, y + 3.5, notesInnerW);
  let noteY = y + 10.5;
  measuredNoteLines.forEach((lines, idx) => {
    const block = noteBlocks[idx];
    doc.setFont(FONT_FAMILY, block.bold ? 'bold' : 'normal');
    doc.setFontSize(7.7);
    setColor(block.italic ? COLORS.body : COLORS.muted);
    if (block.bold && lines.length === 1) {
      doc.setFont(FONT_FAMILY, 'bold');
      setColor(COLORS.ink);
      doc.text(block.bold, marginX + notesPad, noteY + 2.4);
      const bw = doc.getTextWidth(block.bold);
      doc.setFont(FONT_FAMILY, 'normal');
      setColor(COLORS.muted);
      doc.text(block.text, marginX + notesPad + bw, noteY + 2.4);
      noteY += 3.55 + 1.6;
    } else {
      doc.setFont(FONT_FAMILY, 'normal');
      setColor(block.italic ? COLORS.body : COLORS.muted);
      doc.text(lines, marginX + notesPad, noteY + 2.4);
      noteY += lines.length * 3.55 + 1.6;
    }
  });

  // Draw Totals box
  setFill(COLORS.surfaceTint);
  setDraw(COLORS.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(totalsBoxX, y, totalsBoxW, bottomBlockH, 2, 2, 'FD');

  let ty = y + 4.5;
  for (const row of totalLinesList) {
    if (row.dashedTop) {
      ty += 1.4;
      setDraw(COLORS.borderStrong);
      doc.setLineWidth(0.25);
      doc.setLineDashPattern([1.2, 1.2], 0);
      doc.line(totalsBoxX + 4, ty, totalsBoxX + totalsBoxW - 4, ty);
      doc.setLineDashPattern([], 0);
      ty += 1.4;
    } else if (row.dividerTop) {
      ty += 1.3;
      setDraw(COLORS.borderStrong);
      doc.setLineWidth(0.4);
      doc.line(totalsBoxX + 4, ty, totalsBoxX + totalsBoxW - 4, ty);
      ty += 1.4;
    }

    const fontSize = row.fontSize ?? 8.2;
    doc.setFont(FONT_FAMILY, row.bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    setColor(row.bold ? (row.color === COLORS.danger ? COLORS.danger : COLORS.ink) : (row.color ?? COLORS.muted));
    doc.text(row.label, totalsBoxX + 4, ty + 3.0);

    doc.setFont(FONT_FAMILY, 'bold');
    setColor(row.color ?? COLORS.ink);
    doc.text(row.value, totalsBoxX + totalsBoxW - 4, ty + 3.0, { align: 'right' });

    ty += rowStep;
  }

  // ── Footer ──────────────────────────────────────────────────────────────────
  const footerY = Math.max(y + bottomBlockH + 8, pageHeight - 22);
  const clampedFooterY = footerY <= pageHeight - 10 ? footerY : y + bottomBlockH + 6;
  setDraw(COLORS.border);
  doc.setLineWidth(0.35);
  doc.line(marginX, clampedFooterY, rightX, clampedFooterY);

  let fy = clampedFooterY + 4.2;
  doc.setFont(FONT_FAMILY, 'bold');
  doc.setFontSize(8.4);
  setColor(COLORS.ink);
  doc.text(vm.shopName, pageWidth / 2, fy, { align: 'center' });
  fy += 3.8;

  if (vm.footerContactParts.length > 0) {
    doc.setFont(FONT_FAMILY, 'normal');
    doc.setFontSize(7.6);
    setColor(COLORS.muted);
    doc.text(vm.footerContactParts.join(' · '), pageWidth / 2, fy, { align: 'center' });
    fy += 3.5;
  }
  if (vm.shopGstin) {
    doc.setFont(FONT_FAMILY, 'normal');
    doc.setFontSize(7.6);
    setColor(COLORS.muted);
    doc.text(`GSTIN: ${vm.shopGstin}`, pageWidth / 2, fy, { align: 'center' });
    fy += 3.6;
  }
  doc.setFont(FONT_FAMILY, 'normal');
  doc.setFontSize(7.0);
  setColor(COLORS.subtle);
  doc.text('Generated by Rentive', pageWidth / 2, fy, { align: 'center' });

  return doc;
}

/**
 * Builds compact, A4 single-page GST invoice HTML (used for previews and HTML tests).
 * Strictly presentation-only: uses existing ledger/booking figures with zero money-maths changes.
 * Never prints asset UUIDs, never prints Rentive support email/phone, and never falls back to owner login email.
 */
export function buildInvoiceHtml(input: BuildInvoiceHtmlInput): string {
  const { booking, billing } = input;
  const vm = resolveInvoiceViewModel(input);
  const fmt = (value: number) => escapeHtml(vm.fmt(value));

  return `
    <div class="inv-root">
      <style>
        .inv-root {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          color: #1C1917;
          line-height: 1.45;
          letter-spacing: normal;
          word-spacing: normal;
          width: 100%;
          box-sizing: border-box;
          background: #FFFFFF;
          font-size: 11px;
        }
        .inv-root * { box-sizing: border-box; letter-spacing: normal; word-spacing: normal; }
        .inv-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          border-bottom: 2px solid #E7E2D8;
          padding-bottom: 12px;
          margin-bottom: 14px;
          gap: 16px;
        }
        .inv-brand {
          font-size: 20px;
          font-weight: 800;
          color: #4338CA;
          line-height: 1.15;
        }
        .inv-sub { margin: 2px 0 0; color: #57534E; font-size: 10.5px; }
        .inv-gstin { margin: 3px 0 0; color: #44403C; font-size: 10.5px; font-weight: 700; }
        .inv-meta { text-align: right; color: #57534E; font-size: 10.5px; flex-shrink: 0; max-width: 260px; }
        .inv-title { font-size: 22px; font-weight: 800; margin: 0; color: #1C1917; }
        .inv-id { margin: 4px 0 2px; font-weight: 700; color: #1C1917; font-size: 13px; font-family: monospace; }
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
          letter-spacing: 0.6px;
          color: #4338CA;
          border-bottom: 1px solid #F1EEE7;
          padding-bottom: 4px;
          margin-bottom: 6px;
          font-weight: 800;
        }
        .inv-info p { margin: 2.5px 0; font-size: 11px; }
        .inv-info-row { display: flex; gap: 10px; align-items: baseline; margin: 2.5px 0; font-size: 11px; }
        .inv-info-label {
          font-size: 9.5px;
          color: #6B665F;
          text-transform: uppercase;
          flex: 0 0 96px;
          font-weight: 600;
        }
        .inv-info-value { font-weight: 600; color: #1C1917; min-width: 0; }
        table.inv-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 14px;
        }
        .inv-table th, .inv-table td {
          padding: 7px 8px;
          text-align: left;
          border-bottom: 1px solid #F1EEE7;
          vertical-align: top;
        }
        .inv-table tr { break-inside: avoid; page-break-inside: avoid; }
        .inv-table th {
          font-size: 9.5px;
          text-transform: uppercase;
          color: #6B665F;
          font-weight: 700;
          background: #FBFAF7;
          border-top: 1px solid #E7E2D8;
        }
        .inv-table td.num, .inv-table th.num {
          text-align: right;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .inv-sku {
          display: block;
          font-size: 9.5px;
          color: #6B665F;
          font-weight: 400;
          font-family: monospace;
          margin-top: 1px;
        }
        .inv-bottom {
          display: grid;
          grid-template-columns: 1fr 300px;
          gap: 18px;
          align-items: start;
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .inv-notes {
          background: #FBFAF7;
          border: 1px solid #F1EEE7;
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 10px;
          color: #57534E;
        }
        .inv-notes p { margin: 0 0 6px; }
        .inv-notes p:last-child { margin-bottom: 0; }
        .inv-totals {
          background: #FBFAF7;
          border: 1px solid #E7E2D8;
          border-radius: 8px;
          padding: 10px 14px;
        }
        .inv-row {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          padding: 2.5px 0;
          font-size: 10.5px;
          color: #57534E;
        }
        .inv-row span:first-child { padding-right: 8px; }
        .inv-row span:last-child {
          font-weight: 600;
          color: #1C1917;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .inv-row.grand {
          font-weight: 800;
          font-size: 13px;
          color: #1C1917;
          border-top: 1.5px solid #D8D2C7;
          padding-top: 6px;
          margin-top: 5px;
        }
        .inv-row.grand span:last-child { color: #4338CA; }
        .inv-settlement {
          margin-top: 7px;
          padding-top: 6px;
          border-top: 1px dashed #D8D2C7;
        }
        .inv-row.due {
          margin-top: 5px;
          padding-top: 5px;
          border-top: 1px solid #E7E2D8;
          font-weight: 800;
          font-size: 12px;
          color: #B42318;
        }
        .inv-row.due span:last-child { color: #B42318; }
        .inv-footer {
          text-align: center;
          margin-top: 18px;
          padding-top: 10px;
          border-top: 1px solid #E7E2D8;
          font-size: 10px;
          color: #57534E;
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .inv-footer p { margin: 2px 0; }
        .inv-footer-shop { font-weight: 700; color: #1C1917; font-size: 10.5px; }
        .inv-generated { margin-top: 6px !important; font-size: 9px; color: #8A8175; }
      </style>

      <div class="inv-header">
        <div>
          ${billing?.logoUrl ? `<img src="${escapeHtml(billing.logoUrl)}" alt="${escapeHtml(vm.shopName)}" style="max-height: 36px; max-width: 140px; object-fit: contain; margin-bottom: 5px; display: block;" />` : ''}
          <div class="inv-brand">${escapeHtml(vm.shopName)}</div>
          ${vm.shopAddress ? `<p class="inv-sub">${escapeHtml(vm.shopAddress)}</p>` : ''}
          ${vm.shopStateLabel ? `<p class="inv-sub">State: ${escapeHtml(vm.shopStateLabel)}</p>` : ''}
          ${vm.shopGstin ? `<p class="inv-gstin">GSTIN: ${escapeHtml(vm.shopGstin)}</p>` : ''}
        </div>
        <div class="inv-meta">
          <h1 class="inv-title">TAX INVOICE</h1>
          <p class="inv-id">${escapeHtml(vm.displayInvoiceId)}</p>
          <p>Date: ${escapeHtml(vm.invoiceDateLabel)}</p>
          ${vm.gstSplit.placeOfSupply ? `<p>Place of Supply: <strong>${escapeHtml(vm.gstSplit.placeOfSupply.name)} (${escapeHtml(vm.gstSplit.placeOfSupply.code)})</strong></p>` : ''}
        </div>
      </div>

      <div class="inv-grid">
        <div class="inv-info">
          <div class="inv-section-title">Billed To</div>
          <p class="inv-info-value" style="font-size: 13px; margin-bottom: 3px;">${escapeHtml(booking.customerName)}</p>
          ${booking.customerEmail ? `<p style="color: #57534E;">${escapeHtml(booking.customerEmail)}</p>` : ''}
          ${booking.customerPhone ? `<p style="color: #57534E;">${escapeHtml(booking.customerPhone)}</p>` : ''}
          <p style="color: ${booking.customerTier === 'VIP Gold' ? '#8A5A00' : '#4338CA'}; font-size: 9.5px; font-weight: 700; text-transform: uppercase; margin-top: 3px;">${escapeHtml(booking.customerTier || 'Standard')} Member</p>
        </div>
        <div class="inv-info">
          <div class="inv-section-title">Rental Logistics</div>
          <div class="inv-info-row"><span class="inv-info-label">Pickup</span><span class="inv-info-value">${escapeHtml(vm.pickupLabel)}</span></div>
          <div class="inv-info-row"><span class="inv-info-label">Return</span><span class="inv-info-value">${escapeHtml(vm.returnLabel)} (${vm.days} day${vm.days === 1 ? '' : 's'})</span></div>
          <div class="inv-info-row"><span class="inv-info-label">Fulfillment</span><span class="inv-info-value">${escapeHtml(booking.deliveryType)}</span></div>
          <div class="inv-info-row"><span class="inv-info-label">Status</span><span class="inv-info-value" style="color: #4338CA;">${escapeHtml(booking.status)}</span></div>
        </div>
      </div>

      <div>
        <div class="inv-section-title">Reserved Assets</div>
        <table class="inv-table">
          <thead>
            <tr>
              <th>Item Description</th>
              ${vm.hasSac ? `<th style="width: 74px;">SAC</th>` : ''}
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
                  ${vm.hasSac ? `<td style="font-family: monospace; font-size: 10px; color: #44403C;">${escapeHtml(vm.sacCode)}</td>` : ''}
                  <td class="num">1</td>
                  <td class="num">${vm.days}</td>
                  <td class="num">${fmt(rate)}</td>
                  <td class="num"><strong>${fmt(rate * vm.days)}</strong></td>
                </tr>
              `;
                    })
                    .join('')
                : `
                <tr>
                  <td><span class="inv-info-value">${escapeHtml(booking.assetName)}</span></td>
                  ${vm.hasSac ? `<td style="font-family: monospace; font-size: 10px; color: #44403C;">${escapeHtml(vm.sacCode)}</td>` : ''}
                  <td class="num">1</td>
                  <td class="num">${vm.days}</td>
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
          ${vm.taxRegimeLabel ? `<p><strong>Tax Regime:</strong> ${escapeHtml(vm.taxRegimeLabel)}</p>` : ''}
          ${vm.shopStateLabel ? `<p><strong>Supplier State:</strong> ${escapeHtml(vm.shopStateLabel)}</p>` : ''}
          ${vm.gstSplit.placeOfSupply ? `<p><strong>Place of Supply:</strong> ${escapeHtml(vm.gstSplit.placeOfSupply.name)} (${escapeHtml(vm.gstSplit.placeOfSupply.code)})</p>` : ''}
          ${vm.hasSac ? `<p><strong>SAC:</strong> ${escapeHtml(vm.sacCode)}</p>` : ''}
          <p><strong>Pricing Basis:</strong> ${escapeHtml(vm.taxPricingNote)}</p>
          ${billing?.invoiceTerms ? `<p style="font-style: italic; color: #44403C; margin-top: 6px;">${escapeHtml(billing.invoiceTerms)}</p>` : ''}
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
              <span>${fmt(vm.resolvedDeliveryFee)}</span>
            </div>
          `
              : ''
          }
          ${
            booking.insuranceType !== 'None'
              ? `
            <div class="inv-row">
              <span>Protection (${escapeHtml(booking.insuranceType)})</span>
              <span>${fmt(vm.insuranceCost)}</span>
            </div>
          `
              : ''
          }
          ${
            (booking.discount || 0) > 0
              ? `
            <div class="inv-row">
              <span style="color: #137333; font-weight: 600;">Discount Applied</span>
              <span style="color: #137333;">-${fmt(booking.discount || 0)}</span>
            </div>
          `
              : ''
          }

          ${vm.gstSplit.lines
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
            vm.ledger.lateFees > 0
              ? `
            <div class="inv-row">
              <span style="color: #B42318;">Late Fees</span>
              <span style="color: #B42318;">+${fmt(vm.ledger.lateFees)}</span>
            </div>
          `
              : ''
          }
          ${
            vm.ledger.damageFees > 0
              ? `
            <div class="inv-row">
              <span style="color: #B42318;">Damage Fees</span>
              <span style="color: #B42318;">+${fmt(vm.ledger.damageFees)}</span>
            </div>
          `
              : ''
          }

          <div class="inv-row grand">
            <span>Total Charges</span>
            <span>${fmt(vm.ledger.totalCharged)}</span>
          </div>

          <div class="inv-settlement">
            ${
              vm.ledger.paymentsCollected > 0
                ? `
              <div class="inv-row">
                <span>Payments Collected</span>
                <span style="color: #137333;">-${fmt(vm.ledger.paymentsCollected)}</span>
              </div>
            `
                : ''
            }
            ${
              vm.ledger.depositApplied > 0
                ? `
              <div class="inv-row">
                <span>Deposit Applied</span>
                <span style="color: #4338CA;">-${fmt(vm.ledger.depositApplied)}</span>
              </div>
            `
                : ''
            }
            ${
              vm.ledger.depositHeld > 0
                ? `
              <div class="inv-row">
                <span>Deposit Held</span>
                <span>${fmt(vm.ledger.depositHeld)}</span>
              </div>
            `
                : ''
            }
            ${
              vm.ledger.depositRefunded > 0
                ? `
              <div class="inv-row">
                <span>Deposit Refunded</span>
                <span>-${fmt(vm.ledger.depositRefunded)}</span>
              </div>
            `
                : ''
            }
            ${
              vm.ledger.depositHeld > 0 || vm.ledger.depositBalance > 0
                ? `
              <div class="inv-row">
                <span>Deposit Refundable</span>
                <span>${fmt(vm.ledger.depositBalance)}</span>
              </div>
            `
                : ''
            }
            <div class="inv-row due">
              <span>Balance Due</span>
              <span>${fmt(vm.ledger.amountDue)}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="inv-footer">
        <p class="inv-footer-shop">${escapeHtml(vm.shopName)}</p>
        ${vm.footerContactParts.length > 0 ? `<p>${vm.footerContactParts.map(escapeHtml).join(' &middot; ')}</p>` : ''}
        ${vm.shopGstin ? `<p>GSTIN: <strong>${escapeHtml(vm.shopGstin)}</strong></p>` : ''}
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
  const doc = await generateInvoicePdf({
    booking,
    businessName,
    currency,
    billing,
    ledgerOverride,
    shopContact,
  });

  doc.save(`Invoice-${booking.id}.pdf`);
}

export interface IndianStateEntry {
  code: string;
  name: string;
}

/**
 * Official Indian states and union territories with 2-digit CBIC GST state codes.
 */
export const INDIAN_STATES: readonly IndianStateEntry[] = [
  { code: '01', name: 'Jammu and Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman and Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
] as const;

const STATE_BY_CODE = new Map<string, IndianStateEntry>(INDIAN_STATES.map((s) => [s.code, s]));
const STATE_BY_NAME = new Map<string, IndianStateEntry>(
  INDIAN_STATES.map((s) => [s.name.toLowerCase(), s]),
);

const GSTIN_FORMAT_REGEX = /^\d{2}[A-Z0-9]{13}$/i;

/**
 * Resolves a canonical Indian GST state from an explicit state name / 2-digit code,
 * falling back to the 2-digit prefix of a valid 15-character GSTIN only when the
 * prefix is a real state code.
 */
export function resolveGstState(
  stateOrCode?: string | null,
  gstin?: string | null,
): IndianStateEntry | null {
  const raw = typeof stateOrCode === 'string' ? stateOrCode.trim() : '';
  if (raw) {
    return STATE_BY_CODE.get(raw) ?? STATE_BY_NAME.get(raw.toLowerCase()) ?? null;
  }

  const rawGstin = typeof gstin === 'string' ? gstin.trim() : '';
  if (rawGstin && GSTIN_FORMAT_REGEX.test(rawGstin)) {
    return STATE_BY_CODE.get(rawGstin.slice(0, 2)) ?? null;
  }

  return null;
}

/**
 * Formats an Indian state with its 2-digit GST code, e.g. "Kerala (32)".
 */
export function formatStateWithCode(stateOrCode?: string | null): string {
  const resolved = resolveGstState(stateOrCode);
  return resolved ? `${resolved.name} (${resolved.code})` : '';
}

/**
 * Formats a tax rate cleanly with no trailing zeros or floating-point artefacts.
 * e.g. 18 -> "18", 9.0 -> "9", 2.5 -> "2.5".
 */
export function formatTaxRateLabel(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '0';
  return String(Math.round(rate * 10000) / 10000);
}

/**
 * Formats half of a GST rate cleanly with integer scaling.
 * e.g. 18 -> "9", 12 -> "6", 5 -> "2.5", 0.25 -> "0.125".
 */
export function formatHalfTaxRateLabel(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '0';
  return String(Math.round(rate * 10000) / 20000);
}

export type BookingTaxType = 'cgst_sgst' | 'igst' | 'single' | 'none';
export type BookingTaxMode = 'exclusive' | 'inclusive';

export interface GstSplitLine {
  label: string;
  rate: number;
  amount: number;
}

export type GstSplitMode = 'none' | 'single' | 'intra' | 'inter';

export interface GstSplitResult {
  mode: GstSplitMode;
  isIntraState: boolean | null;
  shopState: IndianStateEntry | null;
  placeOfSupply: IndianStateEntry | null;
  lines: GstSplitLine[];
}

export interface GstSplitInput {
  taxAmount: number;
  taxRate?: number | null;
  taxName?: string | null;
  /** Immutable snapshot persisted on booking at creation. When set, live shopState/shopGstin are NEVER used to re-decide CGST/SGST vs IGST. */
  taxType?: BookingTaxType | null;
  shopState?: string | null;
  shopGstin?: string | null;
  placeOfSupply?: string | null;
}

/**
 * Resolves a snapshotted invoice shop field (name, address, GSTIN) without
 * letting later live profile edits leak onto an already-snapshotted booking.
 */
export function resolveSnapshotShopField(
  snapshotValue?: string | null,
  bookingTaxType?: BookingTaxType | null,
  liveValue?: string | null,
): string {
  if (snapshotValue && snapshotValue.trim()) return snapshotValue.trim();
  if (bookingTaxType) return '';
  return (liveValue || '').trim();
}

/**
 * Resolves the shop state shown on a booking/invoice without letting later
 * profile edits leak onto an already-snapshotted historical invoice.
 */
export function resolveSnapshotShopState(
  bookingShopState?: string | null,
  bookingTaxType?: BookingTaxType | null,
  liveBusinessState?: string | null,
): string {
  return resolveSnapshotShopField(bookingShopState, bookingTaxType, liveBusinessState);
}

/**
 * Presentation-only GST splitter using integer paise so CGST + SGST === taxAmount
 * identically in every case. Never mutates totals or ledger figures.
 *
 * Snapshot guarantee: when `taxType` is provided ('cgst_sgst' | 'igst' | 'single' | 'none'),
 * it is authoritative and later shop-state / GSTIN changes NEVER flip historical invoices.
 */
export function computeGstSplit(input: GstSplitInput): GstSplitResult {
  const totalPaise = Math.round((Number(input.taxAmount) || 0) * 100);
  const taxRate = Number(input.taxRate) || 0;
  const taxName = (input.taxName || 'GST').trim() || 'GST';
  const hasSnapshotTaxType = Boolean(input.taxType);
  const shopState = hasSnapshotTaxType
    ? resolveGstState(input.shopState)
    : resolveGstState(input.shopState, input.shopGstin);
  const explicitPos = resolveGstState(input.placeOfSupply);
  const placeOfSupply = hasSnapshotTaxType ? explicitPos : (explicitPos ?? shopState);

  if (totalPaise <= 0 || input.taxType === 'none') {
    return {
      mode: 'none',
      isIntraState: null,
      shopState,
      placeOfSupply,
      lines: [],
    };
  }

  const rateSuffix = taxRate > 0 ? ` (${formatTaxRateLabel(taxRate)}%)` : '';
  const buildIntraResult = (): GstSplitResult => {
    const cgstPaise = Math.floor(totalPaise / 2);
    const sgstPaise = totalPaise - cgstPaise;
    const halfRate = Math.round(taxRate * 10000) / 20000;
    const halfSuffix = taxRate > 0 ? ` (${formatHalfTaxRateLabel(taxRate)}%)` : '';
    return {
      mode: 'intra',
      isIntraState: true,
      shopState,
      placeOfSupply,
      lines: [
        {
          label: `CGST${halfSuffix}`,
          rate: halfRate,
          amount: cgstPaise / 100,
        },
        {
          label: `SGST${halfSuffix}`,
          rate: halfRate,
          amount: sgstPaise / 100,
        },
      ],
    };
  };

  const buildInterResult = (): GstSplitResult => ({
    mode: 'inter',
    isIntraState: false,
    shopState,
    placeOfSupply,
    lines: [
      {
        label: `IGST${rateSuffix}`,
        rate: taxRate,
        amount: totalPaise / 100,
      },
    ],
  });

  const buildSingleResult = (): GstSplitResult => ({
    mode: 'single',
    isIntraState: null,
    shopState,
    placeOfSupply,
    lines: [
      {
        label: `${taxName}${rateSuffix}`,
        rate: taxRate,
        amount: totalPaise / 100,
      },
    ],
  });

  // Authoritative snapshot path: NEVER recompute from live profile state.
  if (input.taxType === 'cgst_sgst') return buildIntraResult();
  if (input.taxType === 'igst') return buildInterResult();
  if (input.taxType === 'single') return buildSingleResult();

  const isGst = /gst/i.test(taxName);

  // Preview / legacy unsnapshotted path: never guess intra-state vs inter-state if state is missing.
  if (!isGst || !shopState || !placeOfSupply) {
    return buildSingleResult();
  }

  return shopState.code === placeOfSupply.code ? buildIntraResult() : buildInterResult();
}

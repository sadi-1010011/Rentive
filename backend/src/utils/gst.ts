import { HttpError } from './httpError';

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
const SAC_DIGITS_REGEX = /^\d{1,10}$/;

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
 * Validates an optional Indian state (name or 2-digit GST code).
 * Blank/null stores null; invalid strings throw HTTP 400.
 */
export function validateCanonicalIndianState(value: unknown, fieldName: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new HttpError(400, `${fieldName} must be a valid Indian state name or 2-digit GST code.`);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;

  const matched = STATE_BY_CODE.get(trimmed) ?? STATE_BY_NAME.get(trimmed.toLowerCase());
  if (!matched) {
    throw new HttpError(
      400,
      `Invalid ${fieldName}: "${trimmed}" is not a recognized Indian state or GST state code.`,
    );
  }
  return matched.name;
}

/**
 * Validates an optional GSTIN / Tax ID:
 * - Blank/null stores null.
 * - If the value matches the 15-character Indian GSTIN shape (2 digits + 13 alnum),
 *   its 2-digit prefix must be a real CBIC Indian GST state code.
 * - Non-GSTIN tax IDs (e.g., international VAT numbers) are left untouched.
 */
export function validateTaxId(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new HttpError(400, 'GSTIN / Tax ID must be a string.');
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (GSTIN_FORMAT_REGEX.test(trimmed)) {
    const stateCode = trimmed.slice(0, 2);
    if (!STATE_BY_CODE.has(stateCode)) {
      throw new HttpError(
        400,
        `Invalid GSTIN: state code "${stateCode}" is not a recognized Indian GST state code.`,
      );
    }
    return trimmed.toUpperCase();
  }
  return trimmed;
}

/**
 * Validates an optional SAC code: trimmed, digits only, blank stores null.
 */
export function validateSacCode(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new HttpError(400, 'SAC code must contain digits only.');
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!SAC_DIGITS_REGEX.test(trimmed)) {
    throw new HttpError(400, 'SAC code must contain digits only (up to 10 digits).');
  }
  return trimmed;
}

export type BookingTaxType = 'cgst_sgst' | 'igst' | 'single' | 'none';
export type BookingTaxMode = 'exclusive' | 'inclusive';

/**
 * Resolves the immutable tax type snapshot at booking creation time.
 * Never guesses CGST/SGST vs IGST when either shop state or place of supply is missing.
 */
export function resolveTaxType(input: {
  taxAmount: number;
  taxName?: string | null;
  shopState?: string | null;
  shopGstin?: string | null;
  placeOfSupply?: string | null;
}): BookingTaxType {
  const totalPaise = Math.round((Number(input.taxAmount) || 0) * 100);
  if (totalPaise <= 0) return 'none';

  const taxName = (input.taxName || 'GST').trim() || 'GST';
  if (!/gst/i.test(taxName)) return 'single';

  const shopState = resolveGstState(input.shopState, input.shopGstin);
  const placeOfSupply = resolveGstState(input.placeOfSupply);
  if (!shopState || !placeOfSupply) return 'single';

  return shopState.code === placeOfSupply.code ? 'cgst_sgst' : 'igst';
}

import { describe, expect, it } from 'vitest';
import {
  INDIAN_STATES,
  computeGstSplit,
  formatHalfTaxRateLabel,
  formatStateWithCode,
  formatTaxRateLabel,
  resolveGstState,
  resolveSnapshotShopState,
} from '@/lib/domain/gst';

describe('GST state resolution & split helper', () => {
  it('resolves canonical Indian states by name (case-insensitive) or 2-digit code', () => {
    expect(resolveGstState('Kerala')).toEqual({ code: '32', name: 'Kerala' });
    expect(resolveGstState('  kerala  ')).toEqual({ code: '32', name: 'Kerala' });
    expect(resolveGstState('32')).toEqual({ code: '32', name: 'Kerala' });
    expect(resolveGstState('29')).toEqual({ code: '29', name: 'Karnataka' });
    expect(formatStateWithCode('Kerala')).toBe('Kerala (32)');
    expect(formatStateWithCode('Narnia')).toBe('');
    expect(INDIAN_STATES.length).toBeGreaterThanOrEqual(36);
  });

  it('derives state from valid 15-char GSTIN prefix and rejects invalid prefixes', () => {
    expect(resolveGstState('', '32AAAAA0000A1Z5')).toEqual({ code: '32', name: 'Kerala' });
    expect(resolveGstState(null, '29ABCDE1234F1Z5')).toEqual({ code: '29', name: 'Karnataka' });
    // Invalid state codes (not real CBIC codes)
    expect(resolveGstState('', '00AAAAA0000A1Z5')).toBeNull();
    expect(resolveGstState('', '99AAAAA0000A1Z5')).toBeNull();
    expect(resolveGstState('', '42AAAAA0000A1Z5')).toBeNull();
    expect(resolveGstState('', '25AAAAA0000A1Z5')).toBeNull();
    expect(resolveGstState('', '28AAAAA0000A1Z5')).toBeNull();
    // Malformed GSTIN length
    expect(resolveGstState('', '32SHORT')).toBeNull();
  });

  it('formats tax rates and half-rates cleanly with no trailing zeroes or float artefacts', () => {
    expect(formatTaxRateLabel(18)).toBe('18');
    expect(formatTaxRateLabel(9.0)).toBe('9');
    expect(formatTaxRateLabel(2.5)).toBe('2.5');
    expect(formatHalfTaxRateLabel(18)).toBe('9');
    expect(formatHalfTaxRateLabel(12)).toBe('6');
    expect(formatHalfTaxRateLabel(5)).toBe('2.5');
    expect(formatHalfTaxRateLabel(28)).toBe('14');
    expect(formatHalfTaxRateLabel(0.25)).toBe('0.125');
  });

  it('splits intra-state GST 18% into exact CGST 9% + SGST 9% (FRESH ₹450 = ₹225 + ₹225)', () => {
    const result = computeGstSplit({
      taxAmount: 450,
      taxRate: 18,
      taxName: 'GST',
      shopState: 'Kerala',
      placeOfSupply: 'Kerala',
    });

    expect(result.mode).toBe('intra');
    expect(result.isIntraState).toBe(true);
    expect(result.shopState?.name).toBe('Kerala');
    expect(result.placeOfSupply?.name).toBe('Kerala');
    expect(result.lines).toEqual([
      { label: 'CGST (9%)', rate: 9, amount: 225 },
      { label: 'SGST (9%)', rate: 9, amount: 225 },
    ]);
  });

  it('defaults blank place of supply to shop state for intra-state split', () => {
    const result = computeGstSplit({
      taxAmount: 450,
      taxRate: 18,
      taxName: 'GST',
      shopGstin: '32AAAAA0000A1Z5',
      placeOfSupply: null,
    });

    expect(result.mode).toBe('intra');
    expect(result.placeOfSupply?.name).toBe('Kerala');
    expect(result.lines).toEqual([
      { label: 'CGST (9%)', rate: 9, amount: 225 },
      { label: 'SGST (9%)', rate: 9, amount: 225 },
    ]);
  });

  it('keeps integer-paise exactness for odd-paise tax so CGST + SGST === taxAmount', () => {
    const result = computeGstSplit({
      taxAmount: 100.01,
      taxRate: 18,
      taxName: 'GST',
      shopState: 'Kerala',
      placeOfSupply: 'Kerala',
    });

    expect(result.lines[0].amount).toBe(50);
    expect(result.lines[1].amount).toBe(50.01);
    const sumPaise = Math.round(result.lines[0].amount * 100) + Math.round(result.lines[1].amount * 100);
    expect(sumPaise).toBe(10001);
  });

  it('returns IGST for inter-state supply', () => {
    const result = computeGstSplit({
      taxAmount: 450,
      taxRate: 18,
      taxName: 'GST',
      shopState: 'Kerala',
      placeOfSupply: 'Karnataka',
    });

    expect(result.mode).toBe('inter');
    expect(result.isIntraState).toBe(false);
    expect(result.lines).toEqual([{ label: 'IGST (18%)', rate: 18, amount: 450 }]);
  });

  it('never guesses state when shop state/GSTIN is missing, returning single GST line', () => {
    const noState = computeGstSplit({
      taxAmount: 450,
      taxRate: 18,
      taxName: 'GST',
      shopState: '',
      shopGstin: '',
      placeOfSupply: '',
    });
    expect(noState.mode).toBe('single');
    expect(noState.isIntraState).toBeNull();
    expect(noState.lines).toEqual([{ label: 'GST (18%)', rate: 18, amount: 450 }]);

    const onlyPos = computeGstSplit({
      taxAmount: 450,
      taxRate: 18,
      taxName: 'GST',
      shopState: '',
      shopGstin: '',
      placeOfSupply: 'Karnataka',
    });
    expect(onlyPos.mode).toBe('single');
    expect(onlyPos.isIntraState).toBeNull();
    expect(onlyPos.lines).toEqual([{ label: 'GST (18%)', rate: 18, amount: 450 }]);
  });

  it('returns single line for non-GST tax labels and empty lines when tax is zero', () => {
    const vat = computeGstSplit({
      taxAmount: 200,
      taxRate: 10,
      taxName: 'VAT',
      shopState: 'Kerala',
      placeOfSupply: 'Kerala',
    });
    expect(vat.mode).toBe('single');
    expect(vat.lines).toEqual([{ label: 'VAT (10%)', rate: 10, amount: 200 }]);

    const zero = computeGstSplit({
      taxAmount: 0,
      taxRate: 18,
      taxName: 'GST',
      shopState: 'Kerala',
      placeOfSupply: 'Kerala',
    });
    expect(zero.mode).toBe('none');
    expect(zero.lines).toEqual([]);
  });

  it('honors snapshotted taxType even after shop state/GSTIN changes (never flips CGST/SGST to IGST)', () => {
    // Old booking snapshotted as intra-state Kerala, now rendered under changed shop state Karnataka
    const oldIntra = computeGstSplit({
      taxAmount: 450,
      taxRate: 18,
      taxName: 'GST',
      taxType: 'cgst_sgst',
      shopState: 'Kerala',
      shopGstin: '29ZZZZZ0000Z1Z5', // live Karnataka GSTIN must NOT flip snapshot
      placeOfSupply: 'Kerala',
    });
    expect(oldIntra.mode).toBe('intra');
    expect(oldIntra.isIntraState).toBe(true);
    expect(oldIntra.shopState?.name).toBe('Kerala');
    expect(oldIntra.lines).toEqual([
      { label: 'CGST (9%)', rate: 9, amount: 225 },
      { label: 'SGST (9%)', rate: 9, amount: 225 },
    ]);

    // Old booking snapshotted as inter-state stays IGST even if shop moves to match place of supply
    const oldInter = computeGstSplit({
      taxAmount: 450,
      taxRate: 18,
      taxName: 'GST',
      taxType: 'igst',
      shopState: 'Kerala',
      placeOfSupply: 'Kerala',
    });
    expect(oldInter.mode).toBe('inter');
    expect(oldInter.isIntraState).toBe(false);
    expect(oldInter.lines).toEqual([{ label: 'IGST (18%)', rate: 18, amount: 450 }]);

    // Legacy row snapshotted as single stays single even if shopState is filled later
    const legacySingle = computeGstSplit({
      taxAmount: 450,
      taxRate: 18,
      taxName: 'GST',
      taxType: 'single',
      shopState: 'Kerala',
      placeOfSupply: null,
    });
    expect(legacySingle.mode).toBe('single');
    expect(legacySingle.lines).toEqual([{ label: 'GST (18%)', rate: 18, amount: 450 }]);

    // resolveSnapshotShopState never leaks live profile state onto snapshotted bookings
    expect(resolveSnapshotShopState('Kerala', 'cgst_sgst', 'Karnataka')).toBe('Kerala');
    expect(resolveSnapshotShopState(null, 'single', 'Karnataka')).toBe('');
    expect(resolveSnapshotShopState(null, null, 'Karnataka')).toBe('Karnataka');
  });
});

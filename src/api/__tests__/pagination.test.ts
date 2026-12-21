import { describe, it, expect } from 'vitest';
import {
  getSafeNextPageParam,
  getSafePageData,
  getSafePageMeta,
  normalizePaginatedCustomersResponse,
  normalizePaginatedResponse,
} from '@/api/pagination';
import type { ApiCustomer } from '@/types/api';

const makeCustomer = (id: string, tier: ApiCustomer['tier'], kyc: string): ApiCustomer => ({
  id,
  name: `Customer ${id}`,
  email: `c${id}@example.com`,
  phone: '9999999999',
  tier,
  dob: undefined,
  avatar_url: undefined,
  address: null,
  notes: null,
  kyc_status: kyc,
});

describe('pagination normalization helpers', () => {
  it('passes through valid paginated responses unchanged', () => {
    const raw = {
      data: [{ id: '1' }, { id: '2' }],
      meta: { page: 2, limit: 2, total: 5, totalPages: 3, hasMore: true },
    };
    expect(normalizePaginatedResponse(raw, { page: 2, limit: 2 })).toEqual(raw);
  });

  it('normalizes legacy raw arrays without crashing and computes meta', () => {
    const raw = [{ id: '1' }, { id: '2' }, { id: '3' }];
    const result = normalizePaginatedResponse(raw, { page: 1, limit: 2 });
    expect(result.data).toEqual([{ id: '1' }, { id: '2' }]);
    expect(result.meta).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasMore: true,
    });
  });

  it('normalizes malformed or missing payloads safely', () => {
    expect(normalizePaginatedResponse(null, { page: 1, limit: 12 })).toEqual({
      data: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 1, hasMore: false },
    });
    expect(normalizePaginatedResponse({ foo: 'bar' }, { page: 1, limit: 10 })).toEqual({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 1, hasMore: false },
    });
  });

  it('computes customer summary from legacy raw array even when filtered', () => {
    const customers = [
      makeCustomer('1', 'VIP Gold', 'Verified'),
      makeCustomer('2', 'Standard', 'Verified'),
      makeCustomer('3', 'Premium', 'Pending'),
      makeCustomer('4', 'Standard', 'Pending'),
    ];
    const result = normalizePaginatedCustomersResponse(customers, {
      page: 1,
      limit: 12,
      filterLegacy: (c) => c.tier === 'VIP Gold',
    });

    expect(result.data).toHaveLength(1);
    expect(result.meta.total).toBe(1);
    expect(result.summary).toEqual({
      total: 4,
      vipCount: 1,
      verifiedCount: 2,
    });
  });

  it('never throws on raw arrays in getSafeNextPageParam / getSafePageData / getSafePageMeta', () => {
    const legacy = [{ id: 'a' }, { id: 'b' }];
    expect(getSafeNextPageParam(legacy)).toBeUndefined();
    expect(getSafePageMeta(legacy)).toBeUndefined();
    expect(getSafePageData(legacy)).toEqual(legacy);
    expect(getSafeNextPageParam(null)).toBeUndefined();
    expect(getSafeNextPageParam({ data: [], meta: { page: 2, hasMore: true } })).toBe(3);
  });
});

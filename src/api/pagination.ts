import type {
  ApiCustomer,
  PaginatedCustomersResponse,
  PaginatedResponse,
  PaginationMeta,
} from '@/types/api';

interface NormalizeOptions<T> {
  page: number;
  limit: number;
  filterLegacy?: (item: T) => boolean;
}

function toSafePositiveInt(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 1 ? Math.floor(num) : fallback;
}

function toSafeNonNegativeInt(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : fallback;
}

/**
 * Normalizes paginated API responses so the UI never crashes when an older backend
 * deployment returns a raw array instead of `{ data, meta }`, or when `meta` is partial.
 */
export function normalizePaginatedResponse<T>(
  raw: unknown,
  { page, limit, filterLegacy }: NormalizeOptions<T>,
): PaginatedResponse<T> {
  const safePage = toSafePositiveInt(page, 1);
  const safeLimit = toSafePositiveInt(limit, 12);

  if (Array.isArray(raw)) {
    const filtered = filterLegacy ? (raw as T[]).filter(filterLegacy) : (raw as T[]);
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const clampedPage = Math.min(safePage, totalPages);
    const from = (clampedPage - 1) * safeLimit;
    const data = filtered.slice(from, from + safeLimit);
    return {
      data,
      meta: {
        page: clampedPage,
        limit: safeLimit,
        total,
        totalPages,
        hasMore: clampedPage < totalPages,
      },
    };
  }

  if (raw && typeof raw === 'object') {
    const record = raw as { data?: unknown; meta?: Partial<PaginationMeta> | null };
    const data = Array.isArray(record.data) ? (record.data as T[]) : [];
    const meta = record.meta && typeof record.meta === 'object' ? record.meta : {};

    const resolvedPage = toSafePositiveInt(meta.page, safePage);
    const resolvedLimit = toSafePositiveInt(meta.limit, safeLimit);
    const total = toSafeNonNegativeInt(meta.total, data.length);
    const totalPages = Math.max(
      1,
      toSafePositiveInt(meta.totalPages, Math.ceil(total / resolvedLimit)),
    );
    const hasMore =
      typeof meta.hasMore === 'boolean' ? meta.hasMore : resolvedPage < totalPages;

    return {
      data,
      meta: {
        page: resolvedPage,
        limit: resolvedLimit,
        total,
        totalPages,
        hasMore,
      },
    };
  }

  return {
    data: [],
    meta: {
      page: safePage,
      limit: safeLimit,
      total: 0,
      totalPages: 1,
      hasMore: false,
    },
  };
}

export function normalizePaginatedCustomersResponse(
  raw: unknown,
  options: NormalizeOptions<ApiCustomer>,
): PaginatedCustomersResponse {
  const base = normalizePaginatedResponse<ApiCustomer>(raw, options);

  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const summaryRaw = (raw as { summary?: Partial<PaginatedCustomersResponse['summary']> | null })
      .summary;
    if (summaryRaw && typeof summaryRaw === 'object') {
      return {
        ...base,
        summary: {
          total: toSafeNonNegativeInt(summaryRaw.total, base.meta.total),
          vipCount: toSafeNonNegativeInt(summaryRaw.vipCount, 0),
          verifiedCount: toSafeNonNegativeInt(summaryRaw.verifiedCount, 0),
        },
      };
    }
  }

  const allCustomers = Array.isArray(raw) ? (raw as ApiCustomer[]) : base.data;
  return {
    ...base,
    summary: {
      total: Array.isArray(raw) ? allCustomers.length : base.meta.total,
      vipCount: allCustomers.filter((c) => c.tier === 'VIP Gold').length,
      verifiedCount: allCustomers.filter((c) => c.kyc_status === 'Verified').length,
    },
  };
}

/**
 * Safely extracts `hasMore` from an unknown paginated page object without ever throwing.
 */
export function getSafeNextPageParam(lastPage: unknown): number | undefined {
  if (!lastPage || typeof lastPage !== 'object') return undefined;
  const meta = (lastPage as { meta?: Partial<PaginationMeta> | null }).meta;
  if (!meta || !meta.hasMore) return undefined;
  return toSafePositiveInt(meta.page, 1) + 1;
}

/**
 * Safely extracts `items` array from either `{ data: T[] }` or a legacy `T[]` page.
 */
export function getSafePageData<T>(page: unknown): T[] {
  if (Array.isArray(page)) return page as T[];
  if (page && typeof page === 'object') {
    const data = (page as { data?: unknown }).data;
    if (Array.isArray(data)) return data as T[];
  }
  return [];
}

/**
 * Safely extracts `meta` from an unknown paginated page object.
 */
export function getSafePageMeta(page: unknown): PaginationMeta | undefined {
  if (!page || typeof page !== 'object' || Array.isArray(page)) return undefined;
  const meta = (page as { meta?: Partial<PaginationMeta> | null }).meta;
  if (!meta || typeof meta !== 'object') return undefined;
  const resolvedPage = toSafePositiveInt(meta.page, 1);
  const limit = toSafePositiveInt(meta.limit, 12);
  const total = toSafeNonNegativeInt(meta.total, 0);
  const totalPages = Math.max(1, toSafePositiveInt(meta.totalPages, Math.ceil(total / limit)));
  const hasMore = typeof meta.hasMore === 'boolean' ? meta.hasMore : resolvedPage < totalPages;
  return { page: resolvedPage, limit, total, totalPages, hasMore };
}

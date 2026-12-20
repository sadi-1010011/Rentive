export interface PaginationParams {
  page: number;
  limit: number;
  from: number;
  to: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

/**
 * Parses opt-in `?page=&limit=` query parameters.
 * Returns `null` when neither is supplied so legacy callers keep receiving raw arrays.
 */
export function parsePagination(
  query: Record<string, unknown>,
  defaultLimit = 12,
  maxLimit = 100,
): PaginationParams | null {
  const hasPage = query.page !== undefined && query.page !== '';
  const hasLimit = query.limit !== undefined && query.limit !== '';
  if (!hasPage && !hasLimit) {
    return null;
  }

  const rawPage = Number(query.page ?? 1);
  const rawLimit = Number(query.limit ?? defaultLimit);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(maxLimit, Math.floor(rawLimit))
      : defaultLimit;

  const from = (page - 1) * limit;
  const to = from + limit - 1;

  return { page, limit, from, to };
}

export function buildPaginatedResponse<T>(
  data: T[],
  totalCount: number | null,
  pagination: PaginationParams,
): PaginatedResponse<T> {
  const total = totalCount ?? data.length;
  const totalPages = Math.max(1, Math.ceil(total / pagination.limit));
  const hasMore = pagination.page < totalPages;

  return {
    data,
    meta: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages,
      hasMore,
    },
  };
}

/**
 * Escapes characters that have special meaning inside PostgREST `.or()` / `ilike` filter values.
 */
export function sanitizeSearchQuery(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/[(),%*]/g, '').slice(0, 80);
}

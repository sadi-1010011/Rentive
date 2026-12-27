import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  isFetching?: boolean;
  onPageChange: (page: number) => void;
  className?: string;
}

function getVisiblePages(current: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);

  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

/**
 * Crisp numbered pagination bar for tablet & desktop screens (`md+`).
 */
export function PaginationBar({
  page,
  totalPages,
  total,
  limit,
  isFetching = false,
  onPageChange,
  className,
}: PaginationBarProps) {
  if (total <= 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);
  const pages = getVisiblePages(page, totalPages);

  return (
    <div
      className={cn(
        'border-edge bg-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-xs',
        className,
      )}
    >
      <p className="text-ink-muted text-xs font-medium whitespace-normal tabular-nums">
        {'Showing '}
        <span className="text-ink font-bold">{start}</span>
        {'–'}
        <span className="text-ink font-bold">{end}</span>
        {' of '}
        <span className="text-ink font-bold">{total}</span>
        {isFetching && (
          <Loader2 className="text-brand ml-2 inline h-3.5 w-3.5 animate-spin align-middle" />
        )}
      </p>

      {totalPages > 1 && (
        <nav className="flex flex-wrap items-center gap-1" aria-label="Pagination">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
            className="border-edge hover:bg-surface-muted text-ink inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>

          {pages.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`e-${idx}`} className="text-ink-muted px-1.5 text-xs">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-current={item === page ? 'page' : undefined}
                onClick={() => onPageChange(item)}
                className={cn(
                  'inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg px-2 text-xs font-bold tabular-nums transition-colors',
                  item === page
                    ? 'bg-brand text-brand-contrast shadow-xs'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink',
                )}
              >
                {item}
              </button>
            ),
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
            className="border-edge hover:bg-surface-muted text-ink inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </nav>
      )}
    </div>
  );
}

interface LoadMoreFooterProps {
  loadedCount: number;
  total: number;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  autoLoad?: boolean;
  label?: string;
  className?: string;
}

/**
 * Mobile-friendly Load More trigger with optional IntersectionObserver auto-loading.
 */
export function LoadMoreFooter({
  loadedCount,
  total,
  hasMore,
  isLoadingMore,
  onLoadMore,
  autoLoad = false,
  label = 'items',
  className,
}: LoadMoreFooterProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoLoad || !hasMore || isLoadingMore) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin: '160px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [autoLoad, hasMore, isLoadingMore, onLoadMore]);

  if (total <= 0) return null;
  const remaining = Math.max(0, total - loadedCount);

  return (
    <div ref={sentinelRef} className={cn('flex flex-col items-center gap-2 pt-2', className)}>
      {hasMore ? (
        <button
          type="button"
          disabled={isLoadingMore}
          onClick={onLoadMore}
          className="border-edge-strong bg-surface hover:bg-surface-muted text-ink inline-flex h-10 w-full max-w-xs cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
        >
          {isLoadingMore && <Loader2 className="text-brand h-3.5 w-3.5 animate-spin" />}
          <span>
            {isLoadingMore
              ? 'Loading...'
              : `Load more (${remaining} more ${label})`}
          </span>
        </button>
      ) : null}
      <p className="text-ink-muted text-[11px] font-medium whitespace-normal tabular-nums">
        {`Showing ${Math.min(loadedCount, total)} of ${total} ${label}`}
      </p>
    </div>
  );
}

import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LoadMoreFooter, PaginationBar } from '../Pagination';

describe('Pagination UI', () => {
  it('renders PaginationBar counts and invokes onPageChange', () => {
    const onPageChange = vi.fn();
    render(
      <PaginationBar page={2} totalPages={5} total={58} limit={12} onPageChange={onPageChange} />,
    );

    expect(screen.getByText(/Showing/)).toBeInTheDocument();
    expect(screen.getByText('13')).toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getByText('58')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it('renders LoadMoreFooter remaining count and triggers onLoadMore', () => {
    const onLoadMore = vi.fn();
    render(
      <LoadMoreFooter
        loadedCount={12}
        total={30}
        hasMore
        isLoadingMore={false}
        onLoadMore={onLoadMore}
        label="customers"
      />,
    );

    const btn = screen.getByRole('button', { name: /Load more \(18 more customers\)/ });
    fireEvent.click(btn);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Showing 12 of 30 customers')).toBeInTheDocument();
  });
});

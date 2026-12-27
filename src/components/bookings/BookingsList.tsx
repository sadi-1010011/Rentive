import React from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';
import { QueryErrorState, ServerWakeBanner } from '@/components/shared';
import { EmptyState, SkeletonCard } from '@/components/ui';
import type { BookingsTab } from '@/lib/domain';
import type { Booking } from '@/types';
import { BookingCard } from './BookingCard';

interface BookingsListProps {
  bookings: Booking[];
  isLoading: boolean;
  isSlow?: boolean;
  retryCount?: number;
  isError?: boolean;
  isRetrying?: boolean;
  onRetry?: () => void;
  isTransitioning: boolean;
  activeTab: BookingsTab;
  searchQuery?: string;
  currencySymbol: string;
  isUpdating: boolean;
  onCreateBooking: () => void;
  onSelectBooking: (booking: Booking) => void;
  onEditDraft: (e: React.MouseEvent, booking: Booking) => void;
  onConfirmDraft: (e: React.MouseEvent, booking: Booking) => void;
  onHandover: (e: React.MouseEvent, booking: Booking) => void;
  onMarkReturned: (e: React.MouseEvent, booking: Booking) => void;
}

export function BookingsList({
  bookings,
  isLoading,
  isSlow = false,
  retryCount = 0,
  isError = false,
  isRetrying = false,
  onRetry,
  isTransitioning,
  activeTab,
  searchQuery = '',
  currencySymbol,
  isUpdating,
  onCreateBooking,
  onSelectBooking,
  onEditDraft,
  onConfirmDraft,
  onHandover,
  onMarkReturned,
}: BookingsListProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {isSlow && <ServerWakeBanner retryCount={retryCount} />}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <QueryErrorState
        title="Could not load bookings"
        description="We ran into a problem fetching your reservations. Please try again."
        isRetrying={isRetrying}
        onRetry={() => onRetry?.()}
      />
    );
  }

  return (
    <div
      className={`grid grid-cols-1 gap-5 transition-all duration-300 ease-out md:grid-cols-2 md:gap-4 lg:grid-cols-3 2xl:grid-cols-4 ${
        isTransitioning ? 'translate-y-2 opacity-0' : 'translate-y-0 opacity-100'
      }`}
    >
      {bookings.length === 0 ? (
        <EmptyState
          icon={CalendarIcon}
          title="No bookings found"
          description={
            searchQuery.trim()
              ? `No bookings match "${searchQuery.trim()}" across all tabs (Upcoming, Active, Completed, Cancelled, Drafts).`
              : 'No reservations match the current filter in this section.'
          }
          actionLabel="Create Booking"
          onAction={onCreateBooking}
          className="bg-surface border-edge-strong col-span-full rounded-2xl border border-dashed"
        />
      ) : (
        bookings.map((booking) => (
          <BookingCard
            key={booking.id}
            booking={booking}
            activeTab={activeTab}
            currencySymbol={currencySymbol}
            isUpdating={isUpdating}
            onSelect={onSelectBooking}
            onEditDraft={onEditDraft}
            onConfirmDraft={onConfirmDraft}
            onHandover={onHandover}
            onMarkReturned={onMarkReturned}
          />
        ))
      )}
    </div>
  );
}

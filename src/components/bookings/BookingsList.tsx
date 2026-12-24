import React from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';
import { EmptyState, SkeletonCard } from '@/components/ui';
import type { Booking } from '@/types';
import { BookingCard } from './BookingCard';

interface BookingsListProps {
  bookings: Booking[];
  isLoading: boolean;
  isTransitioning: boolean;
  activeTab: 'Upcoming' | 'Active' | 'Completed' | 'Drafts';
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
  isTransitioning,
  activeTab,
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
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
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
          description="No reservations match the current filter in this section."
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

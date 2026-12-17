import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingsApi } from '@/api';
import { mapApiBooking } from '@/api/mappers';
import { toast } from '@/hooks/useToast';
import type { Booking } from '@/types';
import {
  getErrorMessage,
  type ApiBooking,
  type CreateBookingPayload,
  type UpdateBookingPayload,
} from '@/types/api';
import { queryKeys } from './queryKeys';

export function useBookingsQuery() {
  return useQuery<ApiBooking[], Error, Booking[]>({
    queryKey: queryKeys.bookings,
    queryFn: bookingsApi.list,
    select: (data) => data.map(mapApiBooking),
  });
}

export function useCreateBookingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateBookingPayload) => bookingsApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
      queryClient.invalidateQueries({ queryKey: queryKeys.unreadNotificationCount });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to create booking.'));
    },
  });
}

export function useUpdateBookingMutation(options?: { showErrorToast?: boolean }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; updates: UpdateBookingPayload }) => bookingsApi.update(vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
    },
    onError: (err: unknown) => {
      if (options?.showErrorToast !== false) {
        toast.error(getErrorMessage(err, 'Failed to update booking.'));
      }
    },
  });
}

export function useDeleteBookingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => bookingsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to delete booking.'));
    },
  });
}

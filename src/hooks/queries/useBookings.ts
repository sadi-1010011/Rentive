import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { bookingsApi } from '@/api';
import { mapApiBooking } from '@/api/mappers';
import { getSafeNextPageParam, getSafePageData, getSafePageMeta } from '@/api/pagination';
import { DEFAULT_PAGE_SIZE } from '@/constants';
import { toast } from '@/hooks/useToast';
import type { Booking } from '@/types';
import {
  getErrorMessage,
  type ApiBooking,
  type CreateBookingPayload,
  type ReturnBookingPayload,
  type UpdateBookingPayload,
} from '@/types/api';
import {
  keepPreviousDataWithinScope,
  queryKeys,
  scopeQueryKey,
  useWorkspaceScope,
} from './queryKeys';

export function useBookingsQuery() {
  const scope = useWorkspaceScope();
  return useQuery<ApiBooking[], Error, Booking[]>({
    queryKey: scopeQueryKey(queryKeys.bookings, scope),
    queryFn: bookingsApi.list,
    select: (data) => data.map(mapApiBooking),
  });
}

export function usePaginatedBookingsQuery(params: {
  page: number;
  limit?: number;
  search?: string;
  tab?: string;
  customerId?: string;
  enabled?: boolean;
}) {
  const scope = useWorkspaceScope();
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  return useQuery({
    queryKey: scopeQueryKey(
      [
        ...queryKeys.bookings,
        'paginated',
        {
          page: params.page,
          limit,
          search: params.search || '',
          tab: params.tab || '',
          customerId: params.customerId || '',
        },
      ],
      scope,
    ),
    queryFn: () =>
      bookingsApi.listPaginated({
        page: params.page,
        limit,
        search: params.search || undefined,
        tab: params.tab || undefined,
        customer_id: params.customerId || undefined,
      }),
    placeholderData: keepPreviousDataWithinScope(scope),
    enabled: params.enabled ?? true,
    select: (res) => {
      const items = getSafePageData<ApiBooking>(res).map(mapApiBooking);
      return {
        items,
        meta: getSafePageMeta(res) ?? {
          page: params.page,
          limit,
          total: items.length,
          totalPages: 1,
          hasMore: false,
        },
      };
    },
  });
}

export function useInfiniteBookingsQuery(params: {
  limit?: number;
  search?: string;
  tab?: string;
  customerId?: string;
  enabled?: boolean;
}) {
  const scope = useWorkspaceScope();
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  return useInfiniteQuery({
    queryKey: scopeQueryKey(
      [
        ...queryKeys.bookings,
        'infinite',
        {
          limit,
          search: params.search || '',
          tab: params.tab || '',
          customerId: params.customerId || '',
        },
      ],
      scope,
    ),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      bookingsApi.listPaginated({
        page: pageParam,
        limit,
        search: params.search || undefined,
        tab: params.tab || undefined,
        customer_id: params.customerId || undefined,
      }),
    getNextPageParam: (lastPage) => getSafeNextPageParam(lastPage),
    enabled: params.enabled ?? true,
    select: (data) => {
      const last = data.pages[data.pages.length - 1];
      const lastMeta = getSafePageMeta(last);
      const items = data.pages.flatMap((p) => getSafePageData<ApiBooking>(p).map(mapApiBooking));
      return {
        items,
        total: lastMeta?.total ?? items.length,
        hasMore: lastMeta?.hasMore ?? false,
      };
    },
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

export function useReturnBookingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; payload: ReturnBookingPayload }) =>
      bookingsApi.returnBooking(vars.id, vars.payload),
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookingPayments(vars.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookingCondition(vars.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      if (res.quarantinedAssetIds && res.quarantinedAssetIds.length > 0) {
        queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceQueue });
        queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceSummary });
        for (const assetId of res.quarantinedAssetIds) {
          queryClient.invalidateQueries({ queryKey: queryKeys.asset(assetId) });
          queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceLogs(assetId) });
          queryClient.invalidateQueries({ queryKey: queryKeys.assetConditionHistory(assetId) });
        }
      }
      queryClient.invalidateQueries({
        queryKey: queryKeys.analyticsAll,
        refetchType: 'all',
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.dashboardMetrics,
        refetchType: 'all',
      });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to return booking.'));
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

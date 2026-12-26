import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { notificationsApi } from '@/api';
import { mapApiNotification, type NotificationItem } from '@/api/mappers';
import { getSafeNextPageParam, getSafePageData, getSafePageMeta } from '@/api/pagination';
import { toast } from '@/hooks/useToast';
import { getErrorMessage, type ApiNotification } from '@/types/api';
import { queryKeys, scopeQueryKey, useWorkspaceScope } from './queryKeys';

export const NOTIFICATIONS_PAGE_SIZE = 20;

export function useNotificationsQuery() {
  const scope = useWorkspaceScope();
  return useQuery<ApiNotification[], Error, NotificationItem[]>({
    queryKey: scopeQueryKey(queryKeys.notifications, scope),
    queryFn: notificationsApi.list,
    select: (data) => data.map(mapApiNotification),
  });
}

export function useInfiniteNotificationsQuery(unreadOnly: boolean) {
  const scope = useWorkspaceScope();
  return useInfiniteQuery({
    queryKey: scopeQueryKey([...queryKeys.notifications, 'infinite', { unreadOnly }], scope),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      notificationsApi.listPaginated({
        page: pageParam,
        limit: NOTIFICATIONS_PAGE_SIZE,
        unread_only: unreadOnly ? true : undefined,
      }),
    getNextPageParam: (lastPage) => getSafeNextPageParam(lastPage),
    select: (data) => {
      const last = data.pages[data.pages.length - 1];
      const lastMeta = getSafePageMeta(last);
      const items = data.pages.flatMap((p) =>
        getSafePageData<ApiNotification>(p).map(mapApiNotification),
      );
      return {
        items,
        total: lastMeta?.total ?? items.length,
        hasMore: lastMeta?.hasMore ?? false,
      };
    },
  });
}

export function useUnreadNotificationCountQuery(enabled = true) {
  const scope = useWorkspaceScope();
  return useQuery<number>({
    queryKey: scopeQueryKey(queryKeys.unreadNotificationCount, scope),
    queryFn: notificationsApi.unreadCount,
    enabled,
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
      queryClient.invalidateQueries({ queryKey: queryKeys.unreadNotificationCount });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to mark notification as read.'));
    },
  });
}

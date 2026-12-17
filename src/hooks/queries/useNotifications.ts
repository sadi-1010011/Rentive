import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/api';
import { mapApiNotification, type NotificationItem } from '@/api/mappers';
import { toast } from '@/hooks/useToast';
import { getErrorMessage, type ApiNotification } from '@/types/api';
import { queryKeys } from './queryKeys';

export function useNotificationsQuery() {
  return useQuery<ApiNotification[], Error, NotificationItem[]>({
    queryKey: queryKeys.notifications,
    queryFn: notificationsApi.list,
    select: (data) => data.map(mapApiNotification),
  });
}

export function useUnreadNotificationCountQuery(enabled = true) {
  return useQuery<number>({
    queryKey: queryKeys.unreadNotificationCount,
    queryFn: async () => {
      const data = await notificationsApi.list();
      return Array.isArray(data) ? data.filter((n) => !n.is_read).length : 0;
    },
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

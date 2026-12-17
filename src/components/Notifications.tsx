import React from 'react';
import { Bell, CheckCircle2, AlertTriangle, Info, Package, Check } from 'lucide-react';
import { PageHeader, Button, EmptyState, SkeletonRow, Tabs } from '@/components/ui';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { getErrorMessage, type ApiNotification } from '@/types/api';
import { toast } from '@/hooks/useToast';
import { formatRelativeTime } from '@/lib/utils';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: ApiNotification['type'];
  time: string;
  timeFull: string;
  isRead: boolean;
  link?: string;
}

export default function Notifications() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = React.useState<'All' | 'Unread'>('All');

  const { data: notifications = [], isLoading } = useQuery<NotificationItem[]>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await api.get<ApiNotification[]>('/notifications');
      return data.map((n: ApiNotification) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        time: formatRelativeTime(n.created_at),
        timeFull: new Date(n.created_at).toLocaleString(),
        isRead: n.is_read,
        link: n.link,
      }));
    },
  });

  const markAsReadMutation = useMutation({
    mutationFn: (id: string) => api.put(`/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unreadCount'] });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to mark notification as read.'));
    },
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllAsRead = () => {
    markAsReadMutation.mutate('all');
  };

  const handleNotificationClick = (id: string, link?: string) => {
    markAsReadMutation.mutate(id);
    if (link) {
      navigate(link);
    }
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filter === 'Unread') return !n.isRead;
    return true;
  });

  const getIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      case 'warning':
        return <Package className="h-5 w-5 text-orange-500" />;
      case 'alert':
        return <AlertTriangle className="h-5 w-5 text-red-500" />;
      case 'info':
      default:
        return <Info className="h-5 w-5 text-blue-500" />;
    }
  };

  const getBgColor = (type: string) => {
    switch (type) {
      case 'success':
        return 'bg-green-50 dark:bg-green-950/60';
      case 'warning':
        return 'bg-orange-50 dark:bg-orange-950/60';
      case 'alert':
        return 'bg-red-50 dark:bg-red-950/60';
      case 'info':
      default:
        return 'bg-blue-50 dark:bg-blue-950/60';
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4 md:space-y-6">
        <PageHeader
          title="Notifications"
          subtitle="Stay updated with your workspace activities"
          backTo="/"
          icon={<Bell className="text-brand h-6 w-6" />}
        />
        <div className="space-y-2.5 md:space-y-3">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fadeIn space-y-4 md:space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Stay updated with your workspace activities"
        backTo="/"
        icon={<Bell className="text-brand h-6 w-6" />}
        actions={
          unreadCount > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleMarkAllAsRead}
              icon={<Check className="h-4 w-4" />}
            >
              Mark all read
            </Button>
          ) : undefined
        }
      />

      <Tabs
        layoutId="notificationsFilterTabs"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'All', label: 'All' },
          { value: 'Unread', label: 'Unread', badge: unreadCount },
        ]}
      />

      <div className="space-y-2.5 md:space-y-3">
        {filteredNotifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You're all caught up!"
            description="No new notifications at this time."
            className="bg-surface border-edge-strong rounded-2xl border border-dashed"
          />
        ) : (
          filteredNotifications.map((notification) => (
            <div
              key={notification.id}
              onClick={() => handleNotificationClick(notification.id, notification.link)}
              className={`flex cursor-pointer gap-3 rounded-xl border p-3.5 transition-all md:gap-4 md:p-4 ${
                notification.isRead
                  ? 'bg-surface border-edge hover:border-edge-strong opacity-75'
                  : 'bg-brand-tint/35 border-brand/25 hover:border-brand dark:border-brand-accent/40 shadow-sm'
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full md:h-10 md:w-10 ${getBgColor(notification.type)}`}
              >
                {getIcon(notification.type)}
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <h3
                    className={`text-sm font-bold ${notification.isRead ? 'text-ink-secondary' : 'text-ink'}`}
                  >
                    {notification.title}
                  </h3>
                  <span
                    title={notification.timeFull}
                    className="text-ink-muted shrink-0 text-[11px] font-medium whitespace-nowrap md:text-xs"
                  >
                    {notification.time}
                  </span>
                </div>
                <p
                  className={`text-sm leading-snug ${notification.isRead ? 'text-ink-muted' : 'text-ink-secondary'}`}
                >
                  {notification.message}
                </p>
              </div>

              {!notification.isRead && (
                <div className="bg-brand mt-1.5 h-2 w-2 shrink-0 rounded-full" />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

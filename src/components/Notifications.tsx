import { useState } from 'react';
import { motion } from 'motion/react';
import { Bell, Check, AlertCircle, AlertTriangle, Info, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ServerWakeBanner } from '@/components/shared';
import {
  Button,
  EmptyState,
  LoadMoreFooter,
  PageHeader,
  SkeletonRow,
  Tabs,
} from '@/components/ui';
import { ROUTES } from '@/constants';
import {
  useInfiniteNotificationsQuery,
  useMarkNotificationReadMutation,
  useUnreadNotificationCountQuery,
} from '@/hooks/queries';
import { useSlowLoading } from '@/hooks/useSlowLoading';
import { EASE_OUT_EXPO } from '@/lib/motion';
import type { NotificationType } from '@/types';

const TYPE_VISUALS: Record<NotificationType, { bg: string; icon: typeof Info; iconClass: string }> =
  {
    success: {
      bg: 'bg-success-tint border border-success-border',
      icon: CheckCircle2,
      iconClass: 'text-success',
    },
    warning: {
      bg: 'bg-warning-tint border border-warning-border',
      icon: AlertTriangle,
      iconClass: 'text-warning',
    },
    alert: {
      bg: 'bg-danger-tint border border-danger-border',
      icon: AlertCircle,
      iconClass: 'text-danger',
    },
    error: {
      bg: 'bg-danger-tint border border-danger-border',
      icon: AlertCircle,
      iconClass: 'text-danger',
    },
    info: {
      bg: 'bg-info-tint border border-info-border',
      icon: Info,
      iconClass: 'text-info',
    },
  };

export default function Notifications() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'All' | 'Unread'>('All');

  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery();
  const { data, isLoading, isError, failureCount, refetch, isFetchingNextPage, fetchNextPage } =
    useInfiniteNotificationsQuery(filter === 'Unread');
  const isSlow = useSlowLoading(isLoading, { isRetrying: failureCount > 0 });
  const markAsReadMutation = useMarkNotificationReadMutation();

  const notifications = data?.items || [];
  const total = data?.total ?? 0;
  const hasMore = data?.hasMore ?? false;

  const handleNotificationClick = (id: string, isRead: boolean, link?: string) => {
    if (!isRead) {
      markAsReadMutation.mutate(id);
    }
    if (link) {
      navigate(link);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4 md:space-y-6">
        <PageHeader
          title="Notifications"
          subtitle="Stay updated with your workspace activities"
          backTo={ROUTES.DASHBOARD}
          icon={<Bell className="text-brand h-6 w-6" />}
        />
        {isSlow && <ServerWakeBanner retryCount={failureCount} />}
        <div className="space-y-2.5 md:space-y-3">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-4 md:space-y-6">
        <PageHeader
          title="Notifications"
          subtitle="Stay updated with your workspace activities"
          backTo={ROUTES.DASHBOARD}
          icon={<Bell className="text-brand h-6 w-6" />}
        />
        <EmptyState
          icon={AlertTriangle}
          title="Could not load notifications"
          description="We ran into a problem fetching your notifications. Please try again."
          actionLabel="Retry"
          onAction={() => void refetch()}
          className="bg-surface border-edge-strong rounded-2xl border border-dashed"
        />
      </div>
    );
  }

  return (
    <div className="animate-fadeIn space-y-4 md:space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Stay updated with your workspace activities"
        backTo={ROUTES.DASHBOARD}
        icon={<Bell className="text-brand h-6 w-6" />}
        actions={
          unreadCount > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => markAsReadMutation.mutate('all')}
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

      <motion.div
        key={filter}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
        className="space-y-2.5 md:space-y-3"
      >
        {notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You're all caught up!"
            description="No new notifications at this time."
            className="bg-surface border-edge-strong rounded-2xl border border-dashed"
          />
        ) : (
          notifications.map((notification) => {
            const visual = TYPE_VISUALS[notification.type] || TYPE_VISUALS.info;
            const Icon = visual.icon;

            return (
              <button
                key={notification.id}
                type="button"
                onClick={() =>
                  handleNotificationClick(notification.id, notification.isRead, notification.link)
                }
                className={`flex w-full cursor-pointer gap-3 rounded-xl border p-3.5 text-left transition-all md:gap-4 md:p-4 ${
                  notification.isRead
                    ? 'bg-surface border-edge hover:border-edge-strong opacity-75'
                    : 'bg-brand-tint/40 border-brand/30 hover:border-brand shadow-sm'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full md:h-10 md:w-10 ${visual.bg}`}
                >
                  <Icon className={`h-5 w-5 ${visual.iconClass}`} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <h3
                      className={`min-w-0 text-sm font-bold break-words ${notification.isRead ? 'text-ink-secondary' : 'text-ink'}`}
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
                    className={`text-sm leading-snug break-words ${notification.isRead ? 'text-ink-muted' : 'text-ink-secondary'}`}
                  >
                    {notification.message}
                  </p>
                </div>

                {!notification.isRead && (
                  <span
                    aria-label="Unread"
                    className="bg-brand mt-1.5 h-2 w-2 shrink-0 rounded-full"
                  />
                )}
              </button>
            );
          })
        )}
      </motion.div>

      {notifications.length > 0 && (
        <LoadMoreFooter
          loadedCount={notifications.length}
          total={total}
          hasMore={hasMore}
          isLoadingMore={isFetchingNextPage}
          onLoadMore={() => fetchNextPage()}
          autoLoad
          label="notifications"
        />
      )}
    </div>
  );
}

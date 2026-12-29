import { useAppStore } from '@/store/useAppStore';
import type { UserProfile } from '@/types';

export const queryKeys = {
  assets: ['assets'] as const,
  asset: (assetId?: string) => ['asset', assetId] as const,
  assetConditionHistory: (assetId?: string) => ['asset_condition_history', assetId] as const,
  bookings: ['bookings'] as const,
  bookingCondition: (bookingId?: string) => ['booking_condition', bookingId] as const,
  bookingPayments: (bookingId?: string) => ['booking_payments', bookingId] as const,
  categories: ['categories'] as const,
  customers: ['customers'] as const,
  customer: (customerId?: string) => ['customer', customerId] as const,
  customerDocuments: (customerId?: string) => ['customer_documents', customerId] as const,
  maintenanceLogs: (assetId?: string) => ['maintenance_logs', assetId] as const,
  maintenanceQueue: ['maintenance_queue'] as const,
  maintenanceSummary: ['maintenance_summary'] as const,
  notifications: ['notifications'] as const,
  unreadNotificationCount: ['notifications', 'unreadCount'] as const,
  analytics: (timeframe: '7d' | '30d' | 'ytd') => ['analytics', timeframe] as const,
  analyticsAll: ['analytics'] as const,
  dashboardMetrics: ['analytics', 'dashboard'] as const,
} as const;

export function getWorkspaceScope(
  user: Pick<UserProfile, 'id' | 'isDemo'> | null | undefined,
): string {
  if (!user) return 'anon';
  return user.isDemo ? `demo:${user.id}` : `user:${user.id}`;
}

export function useWorkspaceScope(): string {
  return useAppStore((s) => getWorkspaceScope(s.user));
}

export function scopeQueryKey<T extends readonly unknown[]>(baseKey: T, scope: string) {
  return [...baseKey, { scope }] as const;
}

/**
 * Returns `previousData` only when the previous query belongs to the exact same
 * workspace/account scope — preventing cross-session leakage even during rapid transitions.
 */
export function keepPreviousDataWithinScope<T>(scope: string) {
  return (
    previousData: T | undefined,
    previousQuery: { queryKey: readonly unknown[] } | undefined,
  ): T | undefined => {
    const lastPart = previousQuery?.queryKey[previousQuery.queryKey.length - 1];
    if (
      lastPart &&
      typeof lastPart === 'object' &&
      'scope' in lastPart &&
      (lastPart as { scope?: unknown }).scope === scope
    ) {
      return previousData;
    }
    return undefined;
  };
}

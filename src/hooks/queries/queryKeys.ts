export const queryKeys = {
  assets: ['assets'] as const,
  asset: (assetId?: string) => ['asset', assetId] as const,
  bookings: ['bookings'] as const,
  categories: ['categories'] as const,
  customers: ['customers'] as const,
  maintenanceLogs: (assetId?: string) => ['maintenance_logs', assetId] as const,
  notifications: ['notifications'] as const,
  unreadNotificationCount: ['notifications', 'unreadCount'] as const,
  analytics: (timeframe: '7d' | '30d' | 'ytd') => ['analytics', timeframe] as const,
  analyticsAll: ['analytics'] as const,
} as const;

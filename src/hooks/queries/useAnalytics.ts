import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '@/api';
import type { AnalyticsReportDto, DashboardMetricsDto } from '@/types/api';
import { queryKeys } from './queryKeys';

export function useAnalyticsReportQuery(timeframe: '7d' | '30d' | 'ytd') {
  return useQuery<AnalyticsReportDto>({
    queryKey: queryKeys.analytics(timeframe),
    queryFn: () => analyticsApi.getReport(timeframe),
  });
}

export function useDashboardMetricsQuery() {
  return useQuery<DashboardMetricsDto>({
    queryKey: queryKeys.dashboardMetrics,
    queryFn: () => analyticsApi.getDashboardMetrics(),
  });
}

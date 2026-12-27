import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '@/api';
import type { AnalyticsReportDto, DashboardMetricsDto } from '@/types/api';
import {
  keepPreviousDataWithinScope,
  queryKeys,
  scopeQueryKey,
  useWorkspaceScope,
} from './queryKeys';

export function useAnalyticsReportQuery(timeframe: '7d' | '30d' | 'ytd') {
  const scope = useWorkspaceScope();
  return useQuery<AnalyticsReportDto>({
    queryKey: scopeQueryKey(queryKeys.analytics(timeframe), scope),
    queryFn: () => analyticsApi.getReport(timeframe),
    placeholderData: keepPreviousDataWithinScope(scope),
  });
}

export function useDashboardMetricsQuery() {
  const scope = useWorkspaceScope();
  return useQuery<DashboardMetricsDto>({
    queryKey: scopeQueryKey(queryKeys.dashboardMetrics, scope),
    queryFn: () => analyticsApi.getDashboardMetrics(),
  });
}

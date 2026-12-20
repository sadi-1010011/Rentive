import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { maintenanceApi } from '@/api';
import { mapApiMaintenanceLog } from '@/api/mappers';
import { toast } from '@/hooks/useToast';
import type { MaintenanceLog } from '@/types';
import {
  getErrorMessage,
  type ApiMaintenanceLog,
  type CreateMaintenancePayload,
} from '@/types/api';
import { queryKeys } from './queryKeys';

export function useMaintenanceLogsQuery(assetId?: string) {
  return useQuery<ApiMaintenanceLog[], Error, MaintenanceLog[]>({
    queryKey: queryKeys.maintenanceLogs(assetId),
    queryFn: async () => {
      if (!assetId) return [];
      return maintenanceApi.listByAsset(assetId);
    },
    select: (data) => data.map(mapApiMaintenanceLog),
    enabled: Boolean(assetId),
  });
}

export const MAINTENANCE_PAGE_SIZE = 20;

export function useInfiniteMaintenanceLogsQuery(assetId?: string, limit = MAINTENANCE_PAGE_SIZE) {
  return useInfiniteQuery({
    queryKey: [...queryKeys.maintenanceLogs(assetId), 'infinite', { limit }],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      maintenanceApi.listByAssetPaginated({
        asset_id: assetId!,
        page: pageParam,
        limit,
      }),
    getNextPageParam: (lastPage) => (lastPage.meta.hasMore ? lastPage.meta.page + 1 : undefined),
    enabled: Boolean(assetId),
    select: (data) => {
      const last = data.pages[data.pages.length - 1];
      return {
        items: data.pages.flatMap((p) => p.data.map(mapApiMaintenanceLog)),
        total: last?.meta.total ?? 0,
        hasMore: last?.meta.hasMore ?? false,
      };
    },
  });
}

export function useCreateMaintenanceMutation(assetId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateMaintenancePayload) => maintenanceApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceLogs(assetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to schedule maintenance.'));
    },
  });
}

export function useCompleteMaintenanceMutation(assetId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (logId: string) => maintenanceApi.updateStatus(logId, 'Completed'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceLogs(assetId) });
      if (assetId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.asset(assetId) });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
      toast.success('Maintenance marked completed.');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update maintenance log.'));
    },
  });
}

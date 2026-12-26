import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { maintenanceApi } from '@/api';
import { mapApiMaintenanceLog } from '@/api/mappers';
import { getSafeNextPageParam, getSafePageData, getSafePageMeta } from '@/api/pagination';
import { toast } from '@/hooks/useToast';
import type { MaintenanceLog } from '@/types';
import {
  getErrorMessage,
  type ApiMaintenanceLog,
  type CreateMaintenancePayload,
} from '@/types/api';
import { queryKeys, scopeQueryKey, useWorkspaceScope } from './queryKeys';

export function useMaintenanceLogsQuery(assetId?: string) {
  const scope = useWorkspaceScope();
  return useQuery<ApiMaintenanceLog[], Error, MaintenanceLog[]>({
    queryKey: scopeQueryKey(queryKeys.maintenanceLogs(assetId), scope),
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
  const scope = useWorkspaceScope();
  return useInfiniteQuery({
    queryKey: scopeQueryKey([...queryKeys.maintenanceLogs(assetId), 'infinite', { limit }], scope),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      maintenanceApi.listByAssetPaginated({
        asset_id: assetId!,
        page: pageParam,
        limit,
      }),
    getNextPageParam: (lastPage) => getSafeNextPageParam(lastPage),
    enabled: Boolean(assetId),
    select: (data) => {
      const last = data.pages[data.pages.length - 1];
      const lastMeta = getSafePageMeta(last);
      const items = data.pages.flatMap((p) =>
        getSafePageData<ApiMaintenanceLog>(p).map(mapApiMaintenanceLog),
      );
      return {
        items,
        total: lastMeta?.total ?? items.length,
        hasMore: lastMeta?.hasMore ?? false,
      };
    },
  });
}

export function useMaintenanceSummaryQuery() {
  const scope = useWorkspaceScope();
  return useQuery({
    queryKey: scopeQueryKey(queryKeys.maintenanceSummary, scope),
    queryFn: () => maintenanceApi.summary(),
  });
}

export function useInfiniteMaintenanceQueueQuery(
  params: { status?: string; search?: string; limit?: number } = {},
) {
  const scope = useWorkspaceScope();
  const limit = params.limit ?? MAINTENANCE_PAGE_SIZE;
  return useInfiniteQuery({
    queryKey: scopeQueryKey(
      [...queryKeys.maintenanceQueue, { status: params.status, search: params.search, limit }],
      scope,
    ),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      maintenanceApi.listAllPaginated({
        page: pageParam,
        limit,
        status: params.status,
        search: params.search,
      }),
    getNextPageParam: (lastPage) => getSafeNextPageParam(lastPage),
    select: (data) => {
      const last = data.pages[data.pages.length - 1];
      const lastMeta = getSafePageMeta(last);
      const items = data.pages.flatMap((p) =>
        getSafePageData<ApiMaintenanceLog>(p).map((row) => ({
          ...mapApiMaintenanceLog(row),
          asset: row.assets
            ? {
                id: row.assets.id,
                name: row.assets.name,
                sku: row.assets.sku,
                image: row.assets.image_url || '',
                status: row.assets.status,
              }
            : null,
        })),
      );
      return {
        items,
        total: lastMeta?.total ?? items.length,
        hasMore: lastMeta?.hasMore ?? false,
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
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceQueue });
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceSummary });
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
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceQueue });
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceSummary });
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

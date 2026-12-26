import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assetsApi } from '@/api';
import { mapApiAsset } from '@/api/mappers';
import { toast } from '@/hooks/useToast';
import type { Asset } from '@/types';
import {
  getAssetDeleteBlockedError,
  getErrorMessage,
  type ApiAsset,
  type CreateAssetPayload,
  type UpdateAssetPayload,
} from '@/types/api';
import { queryKeys, scopeQueryKey, useWorkspaceScope } from './queryKeys';

export function useAssetsQuery() {
  const scope = useWorkspaceScope();
  return useQuery<ApiAsset[], Error, Asset[]>({
    queryKey: scopeQueryKey(queryKeys.assets, scope),
    queryFn: assetsApi.list,
    select: (data) => data.map(mapApiAsset),
  });
}

export function useAssetQuery(assetId?: string) {
  const scope = useWorkspaceScope();
  return useQuery<ApiAsset | null, Error, Asset | null>({
    queryKey: scopeQueryKey(queryKeys.asset(assetId), scope),
    queryFn: async () => {
      if (!assetId) return null;
      return assetsApi.getById(assetId);
    },
    select: (data) => (data ? mapApiAsset(data) : null),
    enabled: Boolean(assetId),
  });
}

export function useCreateAssetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAssetPayload) => assetsApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({ queryKey: queryKeys.categories });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to create asset.'));
    },
  });
}

export function useUpdateAssetMutation(assetId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateAssetPayload) => assetsApi.update(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      if (assetId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.asset(assetId) });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.categories });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update asset.'));
    },
  });
}

export function useDeleteAssetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => assetsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({ queryKey: queryKeys.categories });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
    },
    onError: (err: unknown) => {
      if (getAssetDeleteBlockedError(err)) return;
      toast.error(getErrorMessage(err, 'Failed to delete asset.'));
    },
  });
}

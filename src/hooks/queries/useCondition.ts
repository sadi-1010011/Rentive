import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assetsApi, bookingsApi } from '@/api';
import { toast } from '@/hooks/useToast';
import { getErrorMessage } from '@/types/api';
import { queryKeys, scopeQueryKey, useWorkspaceScope } from './queryKeys';

export function useBookingConditionQuery(bookingId?: string, enabled = true) {
  const scope = useWorkspaceScope();
  return useQuery({
    queryKey: scopeQueryKey(queryKeys.bookingCondition(bookingId), scope),
    queryFn: () => bookingsApi.getCondition(bookingId!),
    enabled: Boolean(bookingId) && enabled,
    staleTime: 60 * 1000, // Refresh signed URLs well before 5-min expiry
  });
}

export function useAssetConditionHistoryQuery(assetId?: string, enabled = true) {
  const scope = useWorkspaceScope();
  return useQuery({
    queryKey: scopeQueryKey(queryKeys.assetConditionHistory(assetId), scope),
    queryFn: () => assetsApi.getConditionHistory(assetId!),
    enabled: Boolean(assetId) && enabled,
    staleTime: 60 * 1000,
  });
}

export function useClearAssetQuarantineMutation(assetId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (targetId: string) => assetsApi.clearQuarantine(targetId),
    onSuccess: (res, targetId) => {
      const id = assetId || targetId;
      void queryClient.invalidateQueries({ queryKey: queryKeys.asset(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      void queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceLogs(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceQueue });
      void queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceSummary });
      if (res.remainingPendingLogs > 0) {
        toast.success('Quarantine cleared. Asset remains in Maintenance for another open ticket.');
      } else {
        toast.success(`Quarantine cleared — asset is now ${res.status}.`);
      }
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to clear quarantine.'));
    },
  });
}

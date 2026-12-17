import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { categoriesApi } from '@/api';
import { mapApiCategory } from '@/api/mappers';
import { toast } from '@/hooks/useToast';
import type { Category } from '@/types';
import {
  getErrorMessage,
  type ApiCategory,
  type CreateCategoryPayload,
  type UpdateCategoryPayload,
} from '@/types/api';
import { queryKeys } from './queryKeys';

export function useCategoriesQuery() {
  return useQuery<ApiCategory[], Error, Category[]>({
    queryKey: queryKeys.categories,
    queryFn: categoriesApi.list,
    select: (data) => data.map(mapApiCategory),
  });
}

export function useCreateCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCategoryPayload) => categoriesApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories });
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to create category.'));
    },
  });
}

export function useUpdateCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateCategoryPayload) => categoriesApi.update(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories });
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update category.'));
    },
  });
}

export function useDeleteCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => categoriesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories });
      queryClient.invalidateQueries({ queryKey: queryKeys.assets });
      queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to delete category.'));
    },
  });
}

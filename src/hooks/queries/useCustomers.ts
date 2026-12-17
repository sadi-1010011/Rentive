import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customersApi } from '@/api';
import { mapApiCustomer } from '@/api/mappers';
import { toast } from '@/hooks/useToast';
import type { Customer } from '@/types';
import { getErrorMessage, type ApiCustomer, type CreateCustomerPayload } from '@/types/api';
import { queryKeys } from './queryKeys';

export function useCustomersQuery() {
  return useQuery<ApiCustomer[], Error, Customer[]>({
    queryKey: queryKeys.customers,
    queryFn: customersApi.list,
    select: (data) => data.map(mapApiCustomer),
  });
}

export function useCreateCustomerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCustomerPayload) => customersApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to register customer.'));
    },
  });
}

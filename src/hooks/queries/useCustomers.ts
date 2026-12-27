import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { customersApi } from '@/api';
import { mapApiCustomer, mapApiCustomerDocument } from '@/api/mappers';
import { getSafeNextPageParam, getSafePageData, getSafePageMeta } from '@/api/pagination';
import { DEFAULT_PAGE_SIZE } from '@/constants';
import { toast } from '@/hooks/useToast';
import type { Customer, CustomerDocument } from '@/types';
import {
  getErrorMessage,
  type ApiCustomer,
  type ApiCustomerDocument,
  type CreateCustomerPayload,
  type UpdateCustomerPayload,
} from '@/types/api';
import {
  keepPreviousDataWithinScope,
  queryKeys,
  scopeQueryKey,
  useWorkspaceScope,
} from './queryKeys';

export function useCustomersQuery() {
  const scope = useWorkspaceScope();
  return useQuery<ApiCustomer[], Error, Customer[]>({
    queryKey: scopeQueryKey(queryKeys.customers, scope),
    queryFn: customersApi.list,
    select: (data) => data.map(mapApiCustomer),
  });
}

export function usePaginatedCustomersQuery(params: {
  page: number;
  limit?: number;
  search?: string;
  tier?: string;
  enabled?: boolean;
}) {
  const scope = useWorkspaceScope();
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  return useQuery({
    queryKey: scopeQueryKey(
      [
        ...queryKeys.customers,
        'paginated',
        { page: params.page, limit, search: params.search || '', tier: params.tier || 'All' },
      ],
      scope,
    ),
    queryFn: () =>
      customersApi.listPaginated({
        page: params.page,
        limit,
        search: params.search || undefined,
        tier: params.tier && params.tier !== 'All' ? params.tier : undefined,
      }),
    placeholderData: keepPreviousDataWithinScope(scope),
    enabled: params.enabled ?? true,
    select: (res) => ({
      items: getSafePageData<ApiCustomer>(res).map(mapApiCustomer),
      meta: getSafePageMeta(res) ?? {
        page: params.page,
        limit,
        total: getSafePageData<ApiCustomer>(res).length,
        totalPages: 1,
        hasMore: false,
      },
      summary: res?.summary ?? {
        total: getSafePageMeta(res)?.total ?? getSafePageData<ApiCustomer>(res).length,
        vipCount: 0,
        verifiedCount: 0,
      },
    }),
  });
}

export function useInfiniteCustomersQuery(params: {
  limit?: number;
  search?: string;
  tier?: string;
  enabled?: boolean;
}) {
  const scope = useWorkspaceScope();
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  return useInfiniteQuery({
    queryKey: scopeQueryKey(
      [
        ...queryKeys.customers,
        'infinite',
        { limit, search: params.search || '', tier: params.tier || 'All' },
      ],
      scope,
    ),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      customersApi.listPaginated({
        page: pageParam,
        limit,
        search: params.search || undefined,
        tier: params.tier && params.tier !== 'All' ? params.tier : undefined,
      }),
    getNextPageParam: (lastPage) => getSafeNextPageParam(lastPage),
    enabled: params.enabled ?? true,
    select: (data) => {
      const last = data.pages[data.pages.length - 1];
      const lastMeta = getSafePageMeta(last);
      const items = data.pages.flatMap((p) => getSafePageData<ApiCustomer>(p).map(mapApiCustomer));
      return {
        items,
        total: lastMeta?.total ?? items.length,
        hasMore: lastMeta?.hasMore ?? false,
        summary: last?.summary ?? {
          total: lastMeta?.total ?? items.length,
          vipCount: 0,
          verifiedCount: 0,
        },
      };
    },
  });
}

export function useCustomerQuery(customerId?: string) {
  const scope = useWorkspaceScope();
  return useQuery<ApiCustomer, Error, Customer>({
    queryKey: scopeQueryKey(queryKeys.customer(customerId), scope),
    queryFn: () => customersApi.getById(customerId!),
    enabled: Boolean(customerId),
    select: mapApiCustomer,
  });
}

export function useCustomerDocumentsQuery(customerId?: string) {
  const scope = useWorkspaceScope();
  return useQuery<ApiCustomerDocument[], Error, CustomerDocument[]>({
    queryKey: scopeQueryKey(queryKeys.customerDocuments(customerId), scope),
    queryFn: () => customersApi.listDocuments(customerId!),
    enabled: Boolean(customerId),
    select: (data) => data.map(mapApiCustomerDocument),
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

export function useUpdateCustomerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateCustomerPayload) => customersApi.update(payload),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers });
      queryClient.invalidateQueries({ queryKey: queryKeys.customer(vars.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      toast.success('Customer updated.');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update customer.'));
    },
  });
}

export function useDeleteCustomerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => customersApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customers });
      toast.success('Customer deleted.');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to delete customer.'));
    },
  });
}

export function useAddCustomerDocumentMutation(customerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { document_type: string; document_url: string }) =>
      customersApi.addDocument(customerId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customerDocuments(customerId) });
      toast.success('Document added.');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to save document.'));
    },
  });
}

export function useUpdateCustomerDocumentStatusMutation(customerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      docId,
      status,
    }: {
      docId: string;
      status: 'Pending' | 'Verified' | 'Rejected';
    }) => customersApi.updateDocumentStatus(customerId, docId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customerDocuments(customerId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customer(customerId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.customers });
      toast.success('Verification status updated.');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to update verification status.'));
    },
  });
}

export function useDeleteCustomerDocumentMutation(customerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (docId: string) => customersApi.deleteDocument(customerId, docId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.customerDocuments(customerId) });
      toast.success('Document removed.');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Failed to delete document.'));
    },
  });
}

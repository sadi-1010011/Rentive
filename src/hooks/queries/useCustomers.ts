import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customersApi } from '@/api';
import { mapApiCustomer, mapApiCustomerDocument } from '@/api/mappers';
import { toast } from '@/hooks/useToast';
import type { Customer, CustomerDocument } from '@/types';
import {
  getErrorMessage,
  type ApiCustomer,
  type ApiCustomerDocument,
  type CreateCustomerPayload,
  type UpdateCustomerPayload,
} from '@/types/api';
import { queryKeys } from './queryKeys';

export function useCustomersQuery() {
  return useQuery<ApiCustomer[], Error, Customer[]>({
    queryKey: queryKeys.customers,
    queryFn: customersApi.list,
    select: (data) => data.map(mapApiCustomer),
  });
}

export function useCustomerQuery(customerId?: string) {
  return useQuery<ApiCustomer, Error, Customer>({
    queryKey: queryKeys.customer(customerId),
    queryFn: () => customersApi.getById(customerId!),
    enabled: Boolean(customerId),
    select: mapApiCustomer,
  });
}

export function useCustomerDocumentsQuery(customerId?: string) {
  return useQuery<ApiCustomerDocument[], Error, CustomerDocument[]>({
    queryKey: queryKeys.customerDocuments(customerId),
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

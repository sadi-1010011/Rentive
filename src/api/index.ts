import api from '@/lib/api';
import { isTransientError, MAX_QUERY_RETRIES, retryTransientRead } from '@/lib/queryClient';
import {
  normalizePaginatedCustomersResponse,
  normalizePaginatedResponse,
} from '@/api/pagination';
import { DEMO_READ_ONLY_MESSAGE, isDemoSessionActive } from '@/lib/demoSession';
import { supabase } from '@/lib/supabase';
import { DEFAULT_USER_NOTIFICATION_PREFS } from '@/constants';
import type { Session } from '@supabase/supabase-js';
import type { NotificationPreferences, UserProfile } from '@/types';
import type {
  AnalyticsReportDto,
  ApiAsset,
  ApiBooking,
  ApiCategory,
  ApiCustomer,
  ApiCustomerDocument,
  ApiMaintenanceLog,
  ApiNotification,
  ApiPaymentEntry,
  AssetConditionHistoryResponse,
  AssetDeletionCheckResponse,
  BookingConditionResponse,
  ConditionEventType,
  ConditionPhotoUploadUrlResponse,
  ApiConditionChecklistItem,
  ApiConditionEvent,
  ApiConditionPhoto,
  CreateAssetPayload,
  CreateBookingPayload,
  CreateCategoryPayload,
  CreateCustomerPayload,
  CreateMaintenancePayload,
  DashboardMetricsDto,
  ExtendBookingResponse,
  MaintenanceSummaryDto,
  PaginatedCustomersResponse,
  PaginatedResponse,
  PaymentLedgerResponse,
  QuoteBookingPayload,
  QuoteBookingResponse,
  ReturnBookingPayload,
  ReturnBookingResponse,
  UpdateAssetPayload,
  UpdateBookingPayload,
  UpdateCategoryPayload,
  UpdateCustomerPayload,
} from '@/types/api';

export const assetsApi = {
  list: async () => {
    const { data } = await api.get<ApiAsset[]>('/assets');
    return data || [];
  },
  listPaginated: async (params: {
    page: number;
    limit: number;
    search?: string;
    category_id?: string;
    status?: string;
  }) => {
    const { data } = await api.get<PaginatedResponse<ApiAsset> | ApiAsset[]>('/assets', { params });
    const search = params.search?.trim().toLowerCase() || '';
    return normalizePaginatedResponse<ApiAsset>(data, {
      page: params.page,
      limit: params.limit,
      filterLegacy: (item) => {
        if (params.category_id && item.category_id !== params.category_id) return false;
        if (params.status && params.status !== 'All' && item.status !== params.status) return false;
        if (search) {
          return (
            item.name?.toLowerCase().includes(search) || item.sku?.toLowerCase().includes(search)
          );
        }
        return true;
      },
    });
  },
  getById: async (id: string) => {
    const { data } = await api.get<ApiAsset>(`/assets/${id}`);
    return data;
  },
  checkDeletion: async (id: string) => {
    const { data } = await api.get<AssetDeletionCheckResponse>(`/assets/${id}/deletion-check`);
    return data;
  },
  create: (payload: CreateAssetPayload) => api.post<ApiAsset>('/assets', payload),
  update: ({ id, ...payload }: UpdateAssetPayload) => api.put<ApiAsset>(`/assets/${id}`, payload),
  remove: (id: string) => api.delete(`/assets/${id}`),
  getConditionHistory: async (id: string) => {
    const { data } = await api.get<AssetConditionHistoryResponse>(`/assets/${id}/condition-history`);
    return data;
  },
  clearQuarantine: async (id: string) => {
    const { data } = await api.post<{
      asset: ApiAsset;
      status: string;
      quarantineCleared: boolean;
      remainingPendingLogs: number;
      completedMaintenanceLogId: string | null;
    }>(`/assets/${id}/clear-quarantine`);
    return data;
  },
};

export const categoriesApi = {
  list: async () => {
    const { data } = await api.get<ApiCategory[]>('/categories');
    return data || [];
  },
  listPaginated: async (params: { page: number; limit: number; search?: string }) => {
    const { data } = await api.get<PaginatedResponse<ApiCategory> | ApiCategory[]>('/categories', {
      params,
    });
    const search = params.search?.trim().toLowerCase() || '';
    return normalizePaginatedResponse<ApiCategory>(data, {
      page: params.page,
      limit: params.limit,
      filterLegacy: (item) => (!search ? true : item.name?.toLowerCase().includes(search)),
    });
  },
  create: (payload: CreateCategoryPayload) =>
    api.post<ApiCategory>('/categories', {
      name: payload.title,
      image_url: payload.image,
      ...(payload.checklistTemplate !== undefined
        ? { checklist_template: payload.checklistTemplate }
        : {}),
    }),
  update: ({ id, ...payload }: UpdateCategoryPayload) =>
    api.put<ApiCategory>(`/categories/${id}`, {
      name: payload.title,
      image_url: payload.image,
      ...(payload.checklistTemplate !== undefined
        ? { checklist_template: payload.checklistTemplate }
        : {}),
    }),
  remove: (id: string) => api.delete(`/categories/${id}`),
};

export const bookingsApi = {
  list: async () => {
    const { data } = await api.get<ApiBooking[]>('/bookings');
    return data || [];
  },
  listPaginated: async (params: {
    page: number;
    limit: number;
    search?: string;
    tab?: string;
    status?: string;
    customer_id?: string;
  }) => {
    const { data } = await api.get<PaginatedResponse<ApiBooking> | ApiBooking[]>('/bookings', {
      params,
    });
    const search = params.search?.trim().toLowerCase() || '';
    return normalizePaginatedResponse<ApiBooking>(data, {
      page: params.page,
      limit: params.limit,
      filterLegacy: (item) => {
        if (params.customer_id && item.customer_id !== params.customer_id) return false;
        if (params.status && params.status !== 'All' && item.status !== params.status) return false;
        if (search) {
          return (
            Boolean(item.notes?.toLowerCase().includes(search)) ||
            Boolean(item.customers?.name?.toLowerCase().includes(search)) ||
            Boolean(item.customers?.email?.toLowerCase().includes(search))
          );
        }
        return true;
      },
    });
  },
  create: (payload: CreateBookingPayload) => api.post<ApiBooking>('/bookings', payload),
  update: ({ id, updates }: { id: string; updates: UpdateBookingPayload }) =>
    api.put<ApiBooking>(`/bookings/${id}`, updates),
  remove: (id: string) => api.delete(`/bookings/${id}`),
  ensureShareToken: async (id: string) => {
    const { data } = await api.post<{ shareToken: string }>(`/bookings/${id}/share-token`);
    return data.shareToken;
  },
  regenerateShareToken: async (id: string) => {
    const { data } = await api.post<{ shareToken: string; regenerated: boolean }>(
      `/bookings/${id}/share-token/regenerate`,
    );
    return data.shareToken;
  },
  revokeShareToken: async (id: string) => {
    const { data } = await api.delete<{ revoked: boolean; hadToken: boolean }>(
      `/bookings/${id}/share-token`,
    );
    return data;
  },
  listPayments: async (bookingId: string) => {
    const { data } = await api.get<PaymentLedgerResponse>(`/bookings/${bookingId}/payments`);
    return data;
  },
  addPayment: async (
    bookingId: string,
    payload: {
      amount: number;
      kind: ApiPaymentEntry['kind'];
      method: string;
      note?: string;
      paid_at?: string;
    },
  ) => {
    const { data } = await api.post<{
      payment: ApiPaymentEntry;
      summary: PaymentLedgerResponse['summary'];
      bookingStatus?: string;
      advancePaid?: number;
    }>(`/bookings/${bookingId}/payments`, payload);
    return data;
  },
  reversePayment: async (bookingId: string, paymentId: string, reason?: string) => {
    const { data } = await api.post<{
      reversal: ApiPaymentEntry;
      summary: PaymentLedgerResponse['summary'];
      balanceAfterReversal: number;
    }>(`/bookings/${bookingId}/payments/${paymentId}/reverse`, {
      reason: reason?.trim() || undefined,
    });
    return data;
  },
  deletePayment: async (bookingId: string, paymentId: string) => {
    const { data } = await api.delete<{
      message: string;
      summary: PaymentLedgerResponse['summary'];
    }>(`/bookings/${bookingId}/payments/${paymentId}`);
    return data;
  },
  quote: async (bookingId: string, payload: QuoteBookingPayload) => {
    const { data } = await api.post<QuoteBookingResponse>(`/bookings/${bookingId}/quote`, payload);
    return data;
  },
  extend: async (bookingId: string, newReturnAt: string) => {
    const { data } = await api.post<ExtendBookingResponse>(`/bookings/${bookingId}/extend`, {
      new_return_at: newReturnAt,
      new_end_date: newReturnAt,
    });
    return data;
  },
  returnBooking: async (bookingId: string, payload: ReturnBookingPayload) => {
    const { data } = await api.post<ReturnBookingResponse>(`/bookings/${bookingId}/return`, payload);
    return data;
  },
  getCondition: async (bookingId: string) => {
    const { data } = await api.get<BookingConditionResponse>(`/bookings/${bookingId}/condition`);
    return data;
  },
  saveConditionEvent: async (
    bookingId: string,
    eventType: ConditionEventType,
    payload: {
      asset_id: string;
      checklist_snapshot: ApiConditionChecklistItem[];
      notes?: string | null;
      quarantine_on_missing?: boolean;
    },
  ) => {
    const { data } = await api.put<{
      event: ApiConditionEvent;
      quarantined: boolean;
      maintenanceLogId: string | null;
    }>(`/bookings/${bookingId}/condition/${eventType}`, payload);
    return data;
  },
  requestConditionPhotoUploadUrl: async (
    bookingId: string,
    payload: {
      asset_id: string;
      event_type: ConditionEventType;
      mime_type: string;
      photo_id?: string;
      caption?: string;
    },
  ) => {
    const { data } = await api.post<ConditionPhotoUploadUrlResponse>(
      `/bookings/${bookingId}/condition-photos/upload-url`,
      payload,
    );
    return data;
  },
  confirmConditionPhoto: async (
    bookingId: string,
    payload: {
      photo_id: string;
      file_size_bytes?: number;
      caption?: string;
    },
  ) => {
    const { data } = await api.post<{ photo: ApiConditionPhoto }>(
      `/bookings/${bookingId}/condition-photos`,
      payload,
    );
    return data;
  },
  uploadConditionPhotoToSignedUrl: async (signedUrl: string, file: File): Promise<void> => {
    const response = await fetch(signedUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type,
        'x-upsert': 'true',
      },
      body: file,
    });
    if (!response.ok) {
      throw new Error(`Upload failed (${response.status}). Please retry.`);
    }
  },
  deleteConditionPhoto: async (bookingId: string, photoId: string) => {
    const { data } = await api.delete<{ deleted: boolean; id: string }>(
      `/bookings/${bookingId}/condition-photos/${photoId}`,
    );
    return data;
  },
  linkConditionPhotosToPayment: async (
    bookingId: string,
    paymentId: string,
    photoIds: string[],
  ) => {
    const { data } = await api.post<{ paymentId: string; linkedPhotoIds: string[] }>(
      `/bookings/${bookingId}/payments/${paymentId}/condition-photos`,
      { photo_ids: photoIds },
    );
    return data;
  },
};

export interface BillingSubscriptionResponse {
  subscription: {
    id: string;
    plan_id: 'trial' | 'starter' | 'growth' | 'business';
    billing_cycle: 'monthly' | 'annual';
    status: string;
    trial_ends_at: string | null;
    current_period_start?: string | null;
    current_period_end: string | null;
    razorpay_order_id?: string | null;
    razorpay_payment_id?: string | null;
    pending_order_id?: string | null;
    pending_plan_id?: 'starter' | 'growth' | 'business' | null;
    pending_billing_cycle?: 'monthly' | 'annual' | null;
    last_payment_status?: 'pending' | 'captured' | 'failed' | 'refunded' | null;
    last_payment_amount_paise?: number | null;
    last_payment_currency?: string | null;
    last_receipt_reference?: string | null;
    last_payment_error?: string | null;
    last_payment_failed_at?: string | null;
  };
  usage: {
    assets: number;
    assetLimit: number | null;
  };
  razorpayConfigured: boolean;
  plans: Record<
    'starter' | 'growth' | 'business',
    { name: string; assetLimit: number | null; monthlyInr: number; annualTotalInr: number }
  >;
}

export interface VerifyBillingPaymentResponse {
  verified: boolean;
  activated: boolean;
  status: 'active' | 'confirming';
  message: string;
  subscription: BillingSubscriptionResponse['subscription'];
}

export interface SubscriptionPaymentRecord {
  id: string;
  plan_id: 'starter' | 'growth' | 'business';
  billing_cycle: 'monthly' | 'annual';
  amount_paise: number;
  currency: string;
  status: 'captured' | 'refunded';
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  receipt_reference: string | null;
  period_start: string;
  period_end: string;
  paid_at: string;
  refunded_at: string | null;
}

export interface SubscriptionPaymentReceiptResponse {
  receiptNumber: string;
  documentType: 'PAYMENT_RECEIPT';
  isTaxInvoice: false;
  taxInvoiceNote: string;
  renewalMode: 'manual';
  renewalNote: string;
  payment: SubscriptionPaymentRecord;
  planName: string;
  customer: {
    businessName: string;
    contactName: string;
    address: string;
    email: string;
    gstin: string;
  };
}

export const billingApi = {
  getSubscription: async () => {
    const { data } = await api.get<BillingSubscriptionResponse>('/billing/subscription');
    return data;
  },
  listPayments: async () => {
    const { data } = await api.get<{
      payments: SubscriptionPaymentRecord[];
      migrationPending?: boolean;
    }>('/billing/payments');
    return data;
  },
  getPaymentReceipt: async (paymentId: string) => {
    const { data } = await api.get<SubscriptionPaymentReceiptResponse>(
      `/billing/payments/${paymentId}/receipt`,
    );
    return data;
  },
  createCheckout: async (payload: {
    plan_id: 'starter' | 'growth' | 'business';
    billing_cycle: 'monthly' | 'annual';
  }) => {
    const { data } = await api.post<{
      configured: boolean;
      message?: string;
      orderId?: string;
      amount?: number;
      currency?: string;
      keyId?: string;
      planId: 'starter' | 'growth' | 'business';
      billingCycle: 'monthly' | 'annual';
      planName?: string;
    }>('/billing/checkout', payload);
    return data;
  },
  verifyPayment: async (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    plan_id: 'starter' | 'growth' | 'business';
    billing_cycle: 'monthly' | 'annual';
  }) => {
    const { data } = await api.post<VerifyBillingPaymentResponse>('/billing/verify', payload);
    return data;
  },
};

export interface PublicInvoicePayload {
  invoiceNumber: string;
  booking: ApiBooking;
  ledger?: PaymentLedgerResponse['summary'];
  ledgerEntries?: Array<
    Pick<
      ApiPaymentEntry,
      'id' | 'amount' | 'kind' | 'direction' | 'reversal_of' | 'method' | 'paid_at' | 'note' | 'created_at'
    >
  >;
  business: {
    name: string;
    address: string;
    state?: string;
    email?: string;
    sacCode?: string;
    phone: string;
    currency: string;
    timezone?: string;
    taxId: string;
    taxName: string;
    invoiceTerms: string;
    logoUrl?: string;
    defaultDeliveryFee: number;
    insuranceBasicRate: number;
    insurancePremiumRate: number;
  };
}

export const publicApi = {
  createDemoSession: async () => {
    const { data } = await api.post<{
      token: string;
      expiresAt: string;
      expiresIn: number;
      isDemo: true;
      readOnly: true;
    }>('/public/demo/session');
    return data;
  },
  submitWaitlist: async (payload: { email: string; platform: string; source?: string }) => {
    const { data } = await api.post<{ saved: boolean; alreadyJoined: boolean; message: string }>(
      '/public/waitlist',
      payload,
    );
    return data;
  },
  submitContact: async (payload: {
    name: string;
    email: string;
    phone?: string;
    business_type?: string;
    topic?: string;
    message: string;
  }) => {
    const { data } = await api.post<{
      saved: boolean;
      id: string;
      emailSent: boolean;
      emailConfigured: boolean;
    }>('/public/contact', payload);
    return data;
  },
  getInvoiceByToken: async (token: string) => {
    const { data } = await api.get<PublicInvoicePayload>(`/public/invoices/${token}`);
    return data;
  },
};

export const customersApi = {
  list: async () => {
    const { data } = await api.get<ApiCustomer[]>('/customers');
    return data || [];
  },
  listPaginated: async (params: {
    page: number;
    limit: number;
    search?: string;
    tier?: string;
    kyc_status?: string;
  }) => {
    const { data } = await api.get<PaginatedCustomersResponse | ApiCustomer[]>('/customers', {
      params,
    });
    const search = params.search?.trim().toLowerCase() || '';
    return normalizePaginatedCustomersResponse(data, {
      page: params.page,
      limit: params.limit,
      filterLegacy: (item) => {
        if (params.tier && params.tier !== 'All' && item.tier !== params.tier) return false;
        if (params.kyc_status && params.kyc_status !== 'All' && item.kyc_status !== params.kyc_status) {
          return false;
        }
        if (search) {
          return (
            Boolean(item.name?.toLowerCase().includes(search)) ||
            Boolean(item.email?.toLowerCase().includes(search)) ||
            Boolean(item.phone?.toLowerCase().includes(search))
          );
        }
        return true;
      },
    });
  },
  getById: async (id: string) => {
    const { data } = await api.get<ApiCustomer>(`/customers/${id}`);
    return data;
  },
  create: (payload: CreateCustomerPayload) => api.post<ApiCustomer>('/customers', payload),
  update: ({ id, ...payload }: UpdateCustomerPayload) =>
    api.put<ApiCustomer>(`/customers/${id}`, payload),
  remove: (id: string) => api.delete(`/customers/${id}`),
  listDocuments: async (customerId: string) => {
    const { data } = await api.get<ApiCustomerDocument[]>(`/customers/${customerId}/documents`);
    return data || [];
  },
  addDocument: (customerId: string, payload: { document_type: string; document_url: string }) =>
    api.post<ApiCustomerDocument>(`/customers/${customerId}/documents`, payload),
  updateDocumentStatus: (
    customerId: string,
    docId: string,
    verification_status: 'Pending' | 'Verified' | 'Rejected',
  ) =>
    api.patch<ApiCustomerDocument>(`/customers/${customerId}/documents/${docId}`, {
      verification_status,
    }),
  deleteDocument: (customerId: string, docId: string) =>
    api.delete(`/customers/${customerId}/documents/${docId}`),
};

export const maintenanceApi = {
  listByAsset: async (assetId: string) => {
    const { data } = await api.get<ApiMaintenanceLog[]>(`/maintenance?asset_id=${assetId}`);
    return data || [];
  },
  listByAssetPaginated: async (params: {
    asset_id: string;
    page: number;
    limit: number;
    status?: string;
  }) => {
    const { data } = await api.get<PaginatedResponse<ApiMaintenanceLog> | ApiMaintenanceLog[]>(
      '/maintenance',
      { params },
    );
    return normalizePaginatedResponse<ApiMaintenanceLog>(data, {
      page: params.page,
      limit: params.limit,
      filterLegacy: (item) => {
        if (item.asset_id !== params.asset_id) return false;
        if (params.status && params.status !== 'All' && item.status !== params.status) return false;
        return true;
      },
    });
  },
  listAllPaginated: async (params: {
    page: number;
    limit: number;
    status?: string;
    search?: string;
  }) => {
    const { data } = await api.get<PaginatedResponse<ApiMaintenanceLog> | ApiMaintenanceLog[]>(
      '/maintenance',
      { params },
    );
    const search = params.search?.trim().toLowerCase() || '';
    return normalizePaginatedResponse<ApiMaintenanceLog>(data, {
      page: params.page,
      limit: params.limit,
      filterLegacy: (item) => {
        if (params.status && params.status !== 'All' && item.status !== params.status) return false;
        if (search) {
          return (
            Boolean(item.description?.toLowerCase().includes(search)) ||
            Boolean(item.technician?.toLowerCase().includes(search)) ||
            Boolean(item.assets?.name?.toLowerCase().includes(search)) ||
            Boolean(item.assets?.sku?.toLowerCase().includes(search))
          );
        }
        return true;
      },
    });
  },
  summary: async () => {
    const { data } = await api.get<MaintenanceSummaryDto>('/maintenance/summary');
    return data;
  },
  create: (payload: CreateMaintenancePayload) =>
    api.post<ApiMaintenanceLog>('/maintenance', payload),
  updateStatus: (id: string, status: 'Pending' | 'Completed') =>
    api.put<ApiMaintenanceLog>(`/maintenance/${id}`, { status }),
};

export const notificationsApi = {
  list: async () => {
    const { data } = await api.get<ApiNotification[]>('/notifications');
    return data || [];
  },
  listPaginated: async (params: { page: number; limit: number; unread_only?: boolean }) => {
    const { data } = await api.get<PaginatedResponse<ApiNotification> | ApiNotification[]>(
      '/notifications',
      { params },
    );
    return normalizePaginatedResponse<ApiNotification>(data, {
      page: params.page,
      limit: params.limit,
      filterLegacy: (item) => (!params.unread_only ? true : !item.is_read),
    });
  },
  unreadCount: async () => {
    const { data } = await api.get<{ count: number }>('/notifications/unread-count');
    return data?.count ?? 0;
  },
  markAsRead: (id: string) => api.put(`/notifications/${id}/read`),
};

export const analyticsApi = {
  getReport: async (timeframe: '7d' | '30d' | 'ytd') => {
    const { data } = await api.get<AnalyticsReportDto>('/analytics', {
      params: { timeframe },
    });
    return data;
  },
  getDashboardMetrics: async () => {
    const { data } = await api.get<DashboardMetricsDto>('/analytics/dashboard');
    return data;
  },
};

export const profileApi = {
  hydrateFromDemoToken: async (options?: {
    onRetry?: (attemptNumber: number, error: unknown) => void;
    shouldAbort?: () => boolean;
  }): Promise<UserProfile> => {
    const { data: profile } = await retryTransientRead(
      () => api.get<Record<string, unknown>>('/auth/profile'),
      {
        onRetry: options?.onRetry,
        shouldRetry: (count, error) => {
          if (options?.shouldAbort?.()) return false;
          return count < MAX_QUERY_RETRIES && isTransientError(error);
        },
      },
    );
    let prefs: NotificationPreferences = { ...DEFAULT_USER_NOTIFICATION_PREFS };
    if (profile?.preferences && typeof profile.preferences === 'object') {
      prefs = profile.preferences as NotificationPreferences;
    }

    return {
      id: String(profile?.id || 'demo'),
      name: String(profile?.full_name || 'Demo User'),
      email: '',
      businessName: String(profile?.business_name || 'ShutterCraft Rentals (Demo)'),
      avatar: String(profile?.avatar_url || ''),
      hasCompletedOnboarding: true,
      isDemo: true,
      businessType: String(profile?.industry || 'Audio & Visual'),
      currency: String(profile?.currency || 'INR'),
      timezone: String(profile?.timezone || 'Asia/Kolkata'),
      phone: String(profile?.phone || ''),
      notifications: prefs,
      billing: {
        taxEnabled: Boolean(profile?.tax_enabled),
        taxName: String(profile?.tax_name || 'GST'),
        taxRate: Number(profile?.tax_rate ?? 0),
        taxId: String(profile?.tax_id || ''),
        businessAddress: String(profile?.business_address || ''),
        businessState: String(profile?.business_state || ''),
        businessEmail: String(profile?.business_email || ''),
        sacCode: '',
        invoicePrefix: String(profile?.invoice_prefix || 'DEMO'),
        invoiceTerms: String(profile?.invoice_terms || ''),
        logoUrl: String(profile?.logo_url || ''),
        defaultDeliveryFee: Number(profile?.default_delivery_fee ?? 50),
        defaultSecurityDeposit: Number(profile?.default_security_deposit ?? 500),
        insuranceBasicRate: Number(profile?.insurance_basic_rate ?? 10),
        insurancePremiumRate: Number(profile?.insurance_premium_rate ?? 25),
      },
    };
  },
  hydrateFromSession: async (session: Session): Promise<UserProfile> => {
    const fallbackUser: UserProfile = {
      id: session.user.id,
      name: session.user.user_metadata?.full_name || 'User',
      email: session.user.email || '',
      businessName: '',
      avatar: '',
      hasCompletedOnboarding: false,
      businessType: '',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      phone: '',
      notifications: { ...DEFAULT_USER_NOTIFICATION_PREFS },
    };

    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        return fallbackUser;
      }

      let prefs: NotificationPreferences = { ...DEFAULT_USER_NOTIFICATION_PREFS };
      if (profile?.preferences) {
        try {
          prefs =
            typeof profile.preferences === 'string'
              ? JSON.parse(profile.preferences)
              : profile.preferences;
        } catch {
          // Ignore malformed preferences JSON
        }
      }

      return {
        id: session.user.id,
        name: profile?.full_name || session.user.user_metadata?.full_name || 'User',
        email: session.user.email || '',
        businessName: profile?.business_name || '',
        avatar: profile?.avatar_url || '',
        hasCompletedOnboarding: profile?.onboarding_completed || false,
        isDemo: Boolean((profile as { is_demo?: boolean } | null)?.is_demo),
        businessType: profile?.industry || '',
        currency: profile?.currency || 'INR',
        timezone: profile?.timezone || 'Asia/Kolkata',
        phone: profile?.phone || '',
        notifications: prefs,
        billing: {
          taxEnabled: Boolean(profile?.tax_enabled),
          taxName: profile?.tax_name || 'GST',
          taxRate: Number(profile?.tax_rate ?? 0),
          taxId: profile?.tax_id || '',
          businessAddress: profile?.business_address || '',
          businessState: profile?.business_state || '',
          businessEmail: profile?.business_email || '',
          sacCode: profile?.sac_code || '',
          invoicePrefix: profile?.invoice_prefix || 'INV',
          invoiceTerms: profile?.invoice_terms || '',
          logoUrl: profile?.logo_url || '',
          defaultDeliveryFee: Number(profile?.default_delivery_fee ?? 50),
          defaultSecurityDeposit: Number(profile?.default_security_deposit ?? 500),
          insuranceBasicRate: Number(profile?.insurance_basic_rate ?? 10),
          insurancePremiumRate: Number(profile?.insurance_premium_rate ?? 25),
        },
      };
    } catch {
      return fallbackUser;
    }
  },
  updateProfile: (payload: {
    name: string;
    email: string;
    phone: string;
    company: string;
    currency: string;
    timezone?: string;
    avatarUrl: string;
    notifications: NotificationPreferences;
    taxEnabled?: boolean;
    taxName?: string;
    taxRate?: number;
    taxId?: string;
    businessAddress?: string;
    businessState?: string;
    businessEmail?: string;
    sacCode?: string;
    invoicePrefix?: string;
    invoiceTerms?: string;
    logoUrl?: string;
    defaultDeliveryFee?: number;
    defaultSecurityDeposit?: number;
    insuranceBasicRate?: number;
    insurancePremiumRate?: number;
  }) => api.put('/auth/profile', payload),
  exportData: async (format: 'json' | 'csv'): Promise<Blob> => {
    const response = await api.get<Blob>(`/auth/export`, {
      params: { format },
      responseType: 'blob',
    });
    return response.data;
  },
  deleteAccount: (confirmation: 'DELETE') =>
    api.delete('/auth/account', { data: { confirmation } }),
  saveOnboardingStep: async (params: {
    userId: string;
    businessName: string;
    industry: string;
    completed?: boolean;
  }) => {
    if (isDemoSessionActive()) {
      throw new Error(DEMO_READ_ONLY_MESSAGE);
    }
    const { error } = await supabase.from('profiles').upsert({
      id: params.userId,
      business_name: params.businessName,
      industry: params.industry,
      ...(params.completed !== undefined ? { onboarding_completed: params.completed } : {}),
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  },
  completeOnboarding: async (userId: string) => {
    if (isDemoSessionActive()) {
      throw new Error(DEMO_READ_ONLY_MESSAGE);
    }
    const { error } = await supabase
      .from('profiles')
      .update({
        onboarding_completed: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);
    if (error) throw error;
  },
};

import api from '@/lib/api';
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
  ApiMaintenanceLog,
  ApiNotification,
  CreateAssetPayload,
  CreateBookingPayload,
  CreateCategoryPayload,
  CreateCustomerPayload,
  CreateMaintenancePayload,
  UpdateAssetPayload,
  UpdateBookingPayload,
  UpdateCategoryPayload,
} from '@/types/api';

export const assetsApi = {
  list: async () => {
    const { data } = await api.get<ApiAsset[]>('/assets');
    return data || [];
  },
  getById: async (id: string) => {
    const { data } = await api.get<ApiAsset>(`/assets/${id}`);
    return data;
  },
  create: (payload: CreateAssetPayload) => api.post<ApiAsset>('/assets', payload),
  update: ({ id, ...payload }: UpdateAssetPayload) => api.put<ApiAsset>(`/assets/${id}`, payload),
  remove: (id: string) => api.delete(`/assets/${id}`),
};

export const categoriesApi = {
  list: async () => {
    const { data } = await api.get<ApiCategory[]>('/categories');
    return data || [];
  },
  create: (payload: CreateCategoryPayload) =>
    api.post<ApiCategory>('/categories', { name: payload.title, image_url: payload.image }),
  update: ({ id, ...payload }: UpdateCategoryPayload) =>
    api.put<ApiCategory>(`/categories/${id}`, { name: payload.title, image_url: payload.image }),
  remove: (id: string) => api.delete(`/categories/${id}`),
};

export const bookingsApi = {
  list: async () => {
    const { data } = await api.get<ApiBooking[]>('/bookings');
    return data || [];
  },
  create: (payload: CreateBookingPayload) => api.post<ApiBooking>('/bookings', payload),
  update: ({ id, updates }: { id: string; updates: UpdateBookingPayload }) =>
    api.put<ApiBooking>(`/bookings/${id}`, updates),
  remove: (id: string) => api.delete(`/bookings/${id}`),
};

export const customersApi = {
  list: async () => {
    const { data } = await api.get<ApiCustomer[]>('/customers');
    return data || [];
  },
  create: (payload: CreateCustomerPayload) => api.post<ApiCustomer>('/customers', payload),
};

export const maintenanceApi = {
  listByAsset: async (assetId: string) => {
    const { data } = await api.get<ApiMaintenanceLog[]>(`/maintenance?asset_id=${assetId}`);
    return data || [];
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
  markAsRead: (id: string) => api.put(`/notifications/${id}/read`),
};

export const analyticsApi = {
  getReport: async (timeframe: '7d' | '30d' | 'ytd') => {
    const { data } = await api.get<AnalyticsReportDto>('/analytics', {
      params: { timeframe },
    });
    return data;
  },
};

export const profileApi = {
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
      timezone: 'IST',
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
        businessType: profile?.industry || '',
        currency: profile?.currency || 'INR',
        timezone: profile?.timezone || 'IST',
        phone: profile?.phone || '',
        notifications: prefs,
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
    timezone: string;
    avatarUrl: string;
    notifications: NotificationPreferences;
  }) => api.put('/auth/profile', payload),
  saveOnboardingStep: async (params: {
    userId: string;
    businessName: string;
    industry: string;
    completed?: boolean;
  }) => {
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

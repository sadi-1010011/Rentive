import axios from 'axios';
import { clearDemoSession, getValidDemoToken } from './demoSession';
import { supabase } from './supabase';

const getApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

  if (
    typeof window !== 'undefined' &&
    envUrl.includes('localhost') &&
    window.location.hostname !== 'localhost'
  ) {
    return envUrl.replace('localhost', window.location.hostname);
  }

  return envUrl;
};

const api = axios.create({
  baseURL: getApiUrl(),
  timeout: 15_000,
});

api.interceptors.request.use(async (config) => {
  // Never attach auth tokens to demo session minting itself.
  if (config.url?.includes('/public/demo/session')) {
    return config;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session?.access_token) {
    // Real Supabase session always takes precedence over any leftover demo token.
    clearDemoSession();
    config.headers.Authorization = `Bearer ${session.access_token}`;
    return config;
  }

  const demoToken = getValidDemoToken();
  if (demoToken) {
    config.headers.Authorization = `Bearer ${demoToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      if (getValidDemoToken()) {
        clearDemoSession();
      } else {
        // Clear stale local session on unauthorized responses; AuthGate handles redirect
        void supabase.auth.signOut({ scope: 'local' });
      }
    }
    return Promise.reject(error);
  },
);

export default api;

import axios from 'axios';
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
});

api.interceptors.request.use(async (config) => {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

export default api;

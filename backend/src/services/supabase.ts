import { createClient, SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import type { Database } from '../types/database.types';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export type TypedSupabaseClient = SupabaseClient<Database>;

// Singleton client for auth verification / anon-scoped operations
export const supabase: TypedSupabaseClient = createClient<Database>(supabaseUrl, supabaseAnonKey);

// Memoized admin client singleton for backend service-role operations
let adminClientInstance: TypedSupabaseClient | null = null;

export const getAdminClient = (): TypedSupabaseClient => {
  if (adminClientInstance) return adminClientInstance;

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey || serviceRoleKey.includes('placeholder')) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured');
  }

  adminClientInstance = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return adminClientInstance;
};

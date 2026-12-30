import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from '../config/env';

let adminClient: SupabaseClient | null = null;

/**
 * Returns a Supabase client scoped to the user's JWT so RLS policies apply.
 */
export function createUserSupabaseClient(accessToken: string): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.');
  }
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

/**
 * Returns a Supabase admin client using the service role key (server-side only).
 * Used strictly for token verification or admin operations where explicitly checked.
 */
export function getAdminSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured.');
  }
  if (!adminClient) {
    const key = env.supabaseServiceRoleKey || env.supabaseAnonKey;
    adminClient = createClient(env.supabaseUrl, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return adminClient;
}

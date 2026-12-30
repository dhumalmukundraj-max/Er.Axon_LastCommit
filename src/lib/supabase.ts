import { createClient, SupabaseClient } from '@supabase/supabase-js';

function normalizeSupabaseUrl(raw: string): string {
  const val = raw.trim().replace(/\/+$/, '');
  if (!val) return '';
  if (val.startsWith('http://') || val.startsWith('https://')) return val;
  if (/^[a-z0-9]{16,32}$/i.test(val)) return `https://${val}.supabase.co`;
  return val;
}

const supabaseUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL || '');
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseClientConfigured =
  supabaseUrl.startsWith('http') && supabaseAnonKey.trim().length > 10;

export const supabase: SupabaseClient | null = isSupabaseClientConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

import dotenv from 'dotenv';
import path from 'path';

// Load root .env file regardless of compiled output location
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function normalizeSupabaseUrl(raw: string): string {
  const val = raw.trim().replace(/\/+$/, '');
  if (!val) return '';
  if (val.startsWith('http://') || val.startsWith('https://')) return val;
  if (/^[a-z0-9]{16,32}$/i.test(val)) return `https://${val}.supabase.co`;
  return val;
}

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  allowedOrigins: (
    process.env.ALLOWED_ORIGINS ||
    'http://localhost:5173,http://127.0.0.1:5173,app://-,file://'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  supabaseUrl: normalizeSupabaseUrl(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''),
  supabaseAnonKey:
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  maxUploadSizeBytes: Number(process.env.MAX_UPLOAD_SIZE_BYTES || 10 * 1024 * 1024),
};

export function isGeminiConfigured(): boolean {
  return env.geminiApiKey.trim().length > 10;
}

export function isSupabaseConfigured(): boolean {
  return (
    env.supabaseUrl.startsWith('http') &&
    (env.supabaseAnonKey.trim().length > 10 || env.supabaseServiceRoleKey.trim().length > 10)
  );
}

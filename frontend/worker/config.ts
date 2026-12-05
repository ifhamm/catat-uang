import type { WorkerBindings } from './types';

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

/** Screenshots are smaller than audio recordings; keep a firm ceiling either way. */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/**
 * Resolves the Supabase project URL. Prefers an explicit SUPABASE_URL,
 * otherwise derives it from DATABASE_URL so existing setups keep working.
 */
function deriveSupabaseUrl(dbUrl?: string): string | undefined {
  if (!dbUrl) return undefined;

  const direct = dbUrl.match(/@db\.([a-z0-9]+)\.supabase\.co/i);
  if (direct) return `https://${direct[1]}.supabase.co`;

  const pooler = dbUrl.match(/\/\/postgres\.([a-z0-9]+):[^@]*@[^/]*\.supabase\.com/i);
  if (pooler) return `https://${pooler[1]}.supabase.co`;

  return undefined;
}

export interface WorkerConfig {
  supabaseUrl: string;
  supabaseKey: string;
  supabaseDbKey: string;
  corsOrigins: string[];
  isProd: boolean;
}

/**
 * Resolves runtime configuration from Worker bindings (never process.env).
 */
export function getConfig(env: WorkerBindings): WorkerConfig {
  const supabaseUrl = (env.SUPABASE_URL || deriveSupabaseUrl(env.DATABASE_URL) || '').replace(
    /\/+$/,
    ''
  );

  const supabaseKey = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || '';
  const supabaseDbKey =
    env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SECRET_KEY || supabaseKey;

  const corsOrigins = (
    env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:4173'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    supabaseUrl,
    supabaseKey,
    supabaseDbKey,
    corsOrigins,
    isProd: env.NODE_ENV === 'production',
  };
}

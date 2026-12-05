import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getConfig } from '../config';
import type { WorkerBindings } from '../types';

export type DbClient = SupabaseClient;

/**
 * Creates a per-request Supabase HTTP client (PostgREST over HTTPS).
 * Works natively on Cloudflare Workers without raw TCP sockets or Hyperdrive.
 */
export function createDbClient(env: WorkerBindings): DbClient {
  const { supabaseUrl, supabaseDbKey } = getConfig(env);

  if (!supabaseUrl || !supabaseDbKey) {
    throw new Error(
      'Supabase is not configured (set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY or SUPABASE_PUBLISHABLE_KEY).'
    );
  }

  return createClient(supabaseUrl, supabaseDbKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/** Health check query against Supabase PostgREST. */
export async function checkDbHealth(db: DbClient): Promise<void> {
  const { error } = await db.from('profiles').select('user_id').limit(1);
  if (error) {
    throw new Error(error.message);
  }
}

/** Creates the profile row for a user on first sight. Safe to call repeatedly. */
export async function ensureProfile(db: DbClient, userId: string): Promise<void> {
  const { error } = await db
    .from('profiles')
    .upsert(
      { user_id: userId, timezone: 'Asia/Jakarta', locale: 'id-ID' },
      { onConflict: 'user_id', ignoreDuplicates: true }
    );

  if (error) {
    throw new Error(error.message);
  }
}

import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type TransactionType = 'INCOME' | 'EXPENSE';
export type TransactionSource = 'voice' | 'text' | 'manual' | 'image';

/**
 * Mirrors the `transactions` table defined in `backend/src/db/migrate.ts`.
 */
export interface TransactionRecord {
  id: string;
  user_id: string;
  type: TransactionType;
  amount_idr: number;
  currency: string;
  occurred_on: string;
  category: string;
  description: string | null;
  source: TransactionSource;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface SeedTransactionInput {
  type: TransactionType;
  amount_idr: number;
  category: string;
  occurred_on?: string;
  description?: string;
  source?: TransactionSource;
  deleted_at?: string | null;
}

export interface E2ECredentials {
  supabaseUrl: string;
  supabaseAnonKey: string;
  email: string;
  password: string;
}

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing required E2E environment variable: ${name}. Copy .env.e2e.example to .env.e2e and fill in your test credentials.`
    );
  }
  return value;
}

export function getE2ECredentials(): E2ECredentials {
  return {
    supabaseUrl: requireEnv('SUPABASE_URL'),
    supabaseAnonKey: requireEnv('SUPABASE_ANON_KEY'),
    email: requireEnv('E2E_USER_EMAIL'),
    password: requireEnv('E2E_USER_PASSWORD'),
  };
}

/**
 * Creates a Supabase client authenticated as the dedicated E2E test user
 * using the public anon/publishable key (never the Service Role Key).
 */
export async function createAuthenticatedSupabaseClient(): Promise<{
  client: SupabaseClient;
  userId: string;
  email: string;
  accessToken: string;
}> {
  const { supabaseUrl, supabaseAnonKey, email, password } = getE2ECredentials();

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user || !data.session) {
    throw new Error(`Failed to sign in E2E user (${email}): ${error?.message ?? 'no session returned'}`);
  }

  return { client, userId: data.user.id, email, accessToken: data.session.access_token };
}

/**
 * Returns today's YYYY-MM-DD date string matching `App.tsx` / `HistoryView.tsx`.
 */
export function getAppTodayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Computes a past month's `YYYY-MM`, sample date (`YYYY-MM-15`), and Indonesian
 * display title matching `HomeView.tsx`'s month navigation and header formatter.
 */
export function getPastMonthInfo(monthsAgo: number): {
  month: string;
  sampleDate: string;
  displayTitle: string;
} {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const parts = currentMonth.split('-').map(Number);
  const year = parts[0] ?? new Date().getUTCFullYear();
  const mon = parts[1] ?? new Date().getUTCMonth() + 1;
  const target = new Date(year, mon - 1 - monthsAgo, 1);
  const targetMonth = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
  const displayTitle = target.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  return {
    month: targetMonth,
    sampleDate: `${targetMonth}-15`,
    displayTitle,
  };
}

/**
 * Manages parallel-safe test data isolation for a single Playwright test.
 * Every seeded record carries a unique `[E2E-<hex>]` tag and its ID is tracked
 * so teardown removes only data created by this test run.
 */
export class E2EDataManager {
  readonly tag: string;
  private readonly createdTransactionIds = new Set<string>();
  private hasTaggedData = false;
  private authContext: { client: SupabaseClient; userId: string; accessToken: string } | null = null;

  constructor() {
    this.tag = `E2E-${crypto.randomBytes(4).toString('hex')}`;
  }

  tagDescription(label: string): string {
    this.hasTaggedData = true;
    return `[${this.tag}] ${label}`;
  }

  trackTransactionId(id: string): void {
    this.createdTransactionIds.add(id);
  }

  private async ensureAuth(): Promise<{
    client: SupabaseClient;
    userId: string;
    accessToken: string;
  }> {
    if (!this.authContext) {
      const { client, userId, accessToken } = await createAuthenticatedSupabaseClient();
      this.authContext = { client, userId, accessToken };
    }
    return this.authContext;
  }

  async getUserId(): Promise<string> {
    const { userId } = await this.ensureAuth();
    return userId;
  }

  async getAccessToken(): Promise<string> {
    const { accessToken } = await this.ensureAuth();
    return accessToken;
  }

  async seedTransaction(input: SeedTransactionInput): Promise<TransactionRecord> {
    const { client, userId } = await this.ensureAuth();

    const payload = {
      user_id: userId,
      type: input.type,
      amount_idr: input.amount_idr,
      currency: 'IDR',
      occurred_on: input.occurred_on ?? getAppTodayDate(),
      category: input.category,
      description: this.tagDescription(input.description ?? 'Seeded transaction'),
      source: input.source ?? 'manual',
      version: 1,
      deleted_at: input.deleted_at ?? null,
    };

    const { data, error } = await client
      .from('transactions')
      .insert(payload)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(`Failed to seed E2E transaction: ${error?.message ?? 'no row returned'}`);
    }

    const row = data as TransactionRecord;
    this.createdTransactionIds.add(row.id);
    return row;
  }

  /**
   * Lists all transactions tagged by this test instance, including soft-deleted
   * records, so specs can assert database state and optimistic concurrency fields.
   */
  async listTaggedTransactions(): Promise<TransactionRecord[]> {
    const { client, userId } = await this.ensureAuth();

    const { data, error } = await client
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .ilike('description', `%[${this.tag}]%`)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to list tagged E2E transactions: ${error.message}`);
    }

    return (data ?? []) as TransactionRecord[];
  }

  /**
   * Hard-deletes all transactions created by this test (by tracked IDs and
   * unique tag fallback) along with any linked `operations` idempotency records.
   */
  async cleanup(): Promise<void> {
    if (!this.authContext && this.createdTransactionIds.size === 0 && !this.hasTaggedData) {
      return;
    }

    const { client, userId } = await this.ensureAuth();

    const { data: taggedRows, error: findErr } = await client
      .from('transactions')
      .select('id')
      .eq('user_id', userId)
      .ilike('description', `%[${this.tag}]%`);

    if (findErr) {
      throw new Error(`Failed to query tagged E2E transactions for cleanup: ${findErr.message}`);
    }

    for (const row of taggedRows ?? []) {
      this.createdTransactionIds.add(String(row.id));
    }

    const ids = Array.from(this.createdTransactionIds);
    if (ids.length === 0) {
      this.hasTaggedData = false;
      return;
    }

    const { error: opErr } = await client
      .from('operations')
      .delete()
      .eq('user_id', userId)
      .in('result_id', ids);

    if (opErr) {
      throw new Error(`Failed to clean up E2E operations: ${opErr.message}`);
    }

    const { error: txErr } = await client
      .from('transactions')
      .delete()
      .eq('user_id', userId)
      .in('id', ids);

    if (txErr) {
      throw new Error(`Failed to clean up E2E transactions: ${txErr.message}`);
    }

    this.createdTransactionIds.clear();
    this.hasTaggedData = false;
  }
}

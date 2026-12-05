import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import type { DbClient } from '../db';
import { MockImageParsingService } from '../services/imageParsing/MockImageParsingService';
import { MockTranscriptionService } from '../services/transcription/MockTranscriptionService';
import type { WorkerBindings } from '../types';
import { arrayBufferToBase64 } from '../utils/base64';

interface StoredTx {
  id: string;
  user_id: string;
  type: 'INCOME' | 'EXPENSE';
  amount_idr: number;
  currency: string;
  occurred_on: string;
  category: string;
  description: string | null;
  source: 'voice' | 'text' | 'manual' | 'image';
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface StoredOp {
  user_id: string;
  operation_id: string;
  action: string;
  result_id: string;
  status: string;
}

function createFakeSupabase(options: { failHealth?: boolean | undefined } = {}): {
  db: DbClient;
  transactions: StoredTx[];
  operations: StoredOp[];
  profiles: Set<string>;
} {
  const transactions: StoredTx[] = [];
  const operations: StoredOp[] = [];
  const profiles = new Set<string>();
  let seq = 0;

  class QueryBuilder implements PromiseLike<{ data: any; error: { message: string } | null }> {
    private table: string;
    private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
    private payload: any = null;
    private upsertOpts: { onConflict?: string; ignoreDuplicates?: boolean } = {};
    private filters: Array<(row: any) => boolean> = [];
    private orders: Array<{ col: string; ascending: boolean }> = [];
    private limitVal: number | null = null;
    private rangeVal: [number, number] | null = null;
    private mode: 'many' | 'single' | 'maybeSingle' = 'many';

    constructor(table: string) {
      this.table = table;
    }

    select(_cols?: string) {
      if (this.op === 'select') {
        this.op = 'select';
      }
      return this;
    }

    insert(payload: any) {
      this.op = 'insert';
      this.payload = payload;
      return this;
    }

    update(payload: any) {
      this.op = 'update';
      this.payload = payload;
      return this;
    }

    upsert(payload: any, opts: { onConflict?: string; ignoreDuplicates?: boolean } = {}) {
      this.op = 'upsert';
      this.payload = payload;
      this.upsertOpts = opts;
      return this;
    }

    delete() {
      this.op = 'delete';
      return this;
    }

    eq(col: string, val: any) {
      this.filters.push((row) => row[col] === val);
      return this;
    }

    is(col: string, val: any) {
      this.filters.push((row) => row[col] === val);
      return this;
    }

    not(col: string, operator: string, val: any) {
      if (operator === 'is' && val === null) {
        this.filters.push((row) => row[col] !== null && row[col] !== undefined);
      }
      return this;
    }

    gte(col: string, val: any) {
      this.filters.push((row) => row[col] !== null && String(row[col]) >= String(val));
      return this;
    }

    lt(col: string, val: any) {
      this.filters.push((row) => row[col] !== null && String(row[col]) < String(val));
      return this;
    }

    gt(col: string, val: any) {
      this.filters.push((row) => row[col] !== null && String(row[col]) > String(val));
      return this;
    }

    order(col: string, opts: { ascending?: boolean } = {}) {
      this.orders.push({ col, ascending: opts.ascending ?? true });
      return this;
    }

    limit(n: number) {
      this.limitVal = n;
      return this;
    }

    range(from: number, to: number) {
      this.rangeVal = [from, to];
      return this;
    }

    single() {
      this.mode = 'single';
      return this;
    }

    maybeSingle() {
      this.mode = 'maybeSingle';
      return this;
    }

    private execute(): { data: any; error: { message: string } | null } {
      if (this.table === 'profiles') {
        if (this.op === 'select' && options.failHealth) {
          return { data: null, error: { message: 'Supabase unavailable' } };
        }
        if (this.op === 'upsert' && this.payload?.user_id) {
          profiles.add(String(this.payload.user_id));
          return { data: [this.payload], error: null };
        }
        return {
          data: Array.from(profiles).map((user_id) => ({ user_id })),
          error: null,
        };
      }

      if (this.table === 'operations') {
        if (this.op === 'insert' || this.op === 'upsert') {
          const exists = operations.some(
            (o) =>
              o.user_id === this.payload.user_id &&
              o.operation_id === this.payload.operation_id
          );
          if (!exists) {
            operations.push({ ...this.payload });
          } else if (this.op === 'insert' || !this.upsertOpts.ignoreDuplicates) {
            return { data: null, error: { message: 'duplicate key value violates unique constraint' } };
          }
          return { data: this.mode === 'many' ? [{ ...this.payload }] : { ...this.payload }, error: null };
        }

        const matched = operations.filter((r) => this.filters.every((f) => f(r)));
        if (this.mode === 'maybeSingle') {
          return { data: matched[0] ? { ...matched[0] } : null, error: null };
        }
        return { data: matched.map((r) => ({ ...r })), error: null };
      }

      if (this.table === 'transactions') {
        if (this.op === 'insert') {
          seq += 1;
          const now = new Date().toISOString();
          const row: StoredTx = {
            id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
            user_id: this.payload.user_id,
            type: this.payload.type,
            amount_idr: this.payload.amount_idr,
            currency: this.payload.currency ?? 'IDR',
            occurred_on: this.payload.occurred_on,
            category: this.payload.category,
            description: this.payload.description ?? null,
            source: this.payload.source ?? 'manual',
            version: this.payload.version ?? 1,
            created_at: now,
            updated_at: now,
            deleted_at: null,
          };
          transactions.push(row);
          return {
            data: this.mode === 'many' ? [{ ...row }] : { ...row },
            error: null,
          };
        }

        if (this.op === 'update') {
          const matched = transactions.filter((r) => this.filters.every((f) => f(r)));
          for (const row of matched) {
            Object.assign(row, this.payload);
          }
          const copy = matched.map((r) => ({ ...r }));
          if (this.mode === 'maybeSingle') {
            return { data: copy[0] ?? null, error: null };
          }
          return { data: copy, error: null };
        }

        if (this.op === 'delete') {
          for (let i = transactions.length - 1; i >= 0; i -= 1) {
            if (this.filters.every((f) => f(transactions[i]))) {
              transactions.splice(i, 1);
            }
          }
          return { data: [], error: null };
        }

        let matched = transactions
          .filter((r) => this.filters.every((f) => f(r)))
          .map((r) => ({ ...r }));

        if (this.orders.length > 0) {
          matched.sort((a: any, b: any) => {
            for (const { col, ascending } of this.orders) {
              const av = String(a[col] ?? '');
              const bv = String(b[col] ?? '');
              if (av !== bv) {
                return ascending ? av.localeCompare(bv) : bv.localeCompare(av);
              }
            }
            return 0;
          });
        }

        if (this.rangeVal) {
          const [from, to] = this.rangeVal;
          matched = matched.slice(from, to + 1);
        } else if (this.limitVal !== null) {
          matched = matched.slice(0, this.limitVal);
        }

        if (this.mode === 'single') {
          return matched[0]
            ? { data: matched[0], error: null }
            : { data: null, error: { message: 'Row not found' } };
        }
        if (this.mode === 'maybeSingle') {
          return { data: matched[0] ?? null, error: null };
        }
        return { data: matched, error: null };
      }

      throw new Error(`Unhandled table in fake Supabase: ${this.table}`);
    }

    then<TResult1 = { data: any; error: { message: string } | null }, TResult2 = never>(
      onfulfilled?: ((value: { data: any; error: { message: string } | null }) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
    ): PromiseLike<TResult1 | TResult2> {
      return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
    }
  }

  const db = {
    from(table: string) {
      return new QueryBuilder(table);
    },
  } as unknown as DbClient;

  return { db, transactions, operations, profiles };
}

const TEST_ENV: WorkerBindings = {
  ASSETS: {
    fetch: async () => new Response('asset'),
  } as unknown as Fetcher,
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  CORS_ORIGIN: 'http://localhost:5173',
};

function createTestHarness(options: { failHealth?: boolean | undefined } = {}) {
  const fake = createFakeSupabase(options);
  const app = createApp({
    getDb: () => fake.db,
    getTranscriptionService: () => new MockTranscriptionService({ delayMs: 0 }),
    getImageParsingService: () => new MockImageParsingService({ delayMs: 0 }),
    verifyToken: async (token) => {
      if (token === 'valid-token-user-1') return 'user-1';
      if (token === 'valid-token-user-2') return 'user-2';
      return undefined;
    },
  });

  return { app, fake };
}

const authHeader = (token = 'valid-token-user-1') => ({
  Authorization: `Bearer ${token}`,
});

describe('arrayBufferToBase64', () => {
  it('encodes empty, ASCII, binary, and multi-chunk (>16KB) payloads accurately', () => {
    expect(arrayBufferToBase64(new Uint8Array(0))).toBe('');

    const hello = new TextEncoder().encode('Catat Uang 123!');
    expect(arrayBufferToBase64(hello)).toBe(Buffer.from(hello).toString('base64'));

    const binary = new Uint8Array([0, 127, 128, 255, 10, 200]);
    expect(arrayBufferToBase64(binary.buffer)).toBe(Buffer.from(binary).toString('base64'));

    const large = new Uint8Array(20_000);
    for (let i = 0; i < large.length; i += 1) {
      large[i] = i % 256;
    }
    expect(arrayBufferToBase64(large)).toBe(Buffer.from(large).toString('base64'));
  });
});

describe('Worker Hono API', () => {
  it('GET /health reports database up and 503 when database is down', async () => {
    const okHarness = createTestHarness();
    const okRes = await okHarness.app.request('/health', {}, TEST_ENV);
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as { status: string; database: string };
    expect(okBody.status).toBe('ok');
    expect(okBody.database).toBe('up');

    const failHarness = createTestHarness({ failHealth: true });
    const failRes = await failHarness.app.request('/health', {}, TEST_ENV);
    expect(failRes.status).toBe(503);
    const failBody = (await failRes.json()) as { status: string; database: string };
    expect(failBody.status).toBe('degraded');
    expect(failBody.database).toBe('down');
  });

  it('rejects missing or invalid bearer tokens with 401 and ensures profile once authenticated', async () => {
    const { app, fake } = createTestHarness();

    const noTokenRes = await app.request('/api/transactions', {}, TEST_ENV);
    expect(noTokenRes.status).toBe(401);

    const badTokenRes = await app.request(
      '/api/transactions',
      { headers: authHeader('invalid-token') },
      TEST_ENV
    );
    expect(badTokenRes.status).toBe(401);

    const okRes = await app.request(
      '/api/transactions',
      { headers: authHeader('valid-token-user-1') },
      TEST_ENV
    );
    expect(okRes.status).toBe(200);
    expect(fake.profiles.has('user-1')).toBe(true);
  });

  it('POST /api/text/parse parses Indonesian text drafts and validates input', async () => {
    const { app } = createTestHarness();

    const res = await app.request(
      '/api/text/parse',
      {
        method: 'POST',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'makan siang 25rb' }),
      },
      TEST_ENV
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      type: string;
      amount_idr: number;
      category: string;
    };
    expect(data.type).toBe('EXPENSE');
    expect(data.amount_idr).toBe(25000);
    expect(data.category).toBe('Makan dan minum');

    const incomeRes = await app.request(
      '/api/text/parse',
      {
        method: 'POST',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'gaji 5 juta' }),
      },
      TEST_ENV
    );
    expect(incomeRes.status).toBe(200);
    const incomeData = (await incomeRes.json()) as { type: string; amount_idr: number; category: string };
    expect(incomeData.type).toBe('INCOME');
    expect(incomeData.amount_idr).toBe(5000000);
    expect(incomeData.category).toBe('Gaji');

    const badRes = await app.request(
      '/api/text/parse',
      {
        method: 'POST',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: '' }),
      },
      TEST_ENV
    );
    expect(badRes.status).toBe(400);
  });

  it('POST /api/voice/parse handles File upload via parseBody + MockTranscriptionService and enforces size limit', async () => {
    const { app } = createTestHarness();

    const missingRes = await app.request(
      '/api/voice/parse',
      { method: 'POST', headers: authHeader(), body: new FormData() },
      TEST_ENV
    );
    expect(missingRes.status).toBe(400);

    const form = new FormData();
    form.append('audio', new File([new Uint8Array([1, 2, 3, 4])], 'voice.webm', { type: 'audio/webm' }));
    const okRes = await app.request(
      '/api/voice/parse',
      { method: 'POST', headers: authHeader(), body: form },
      TEST_ENV
    );
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as {
      isMock: boolean;
      text: string;
      detectedNominal: number;
      processingTimeMs: number;
    };
    expect(okBody.isMock).toBe(true);
    expect(typeof okBody.text).toBe('string');
    expect(typeof okBody.detectedNominal).toBe('number');

    const bigForm = new FormData();
    bigForm.append(
      'audio',
      new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'huge.webm', { type: 'audio/webm' })
    );
    const tooLargeRes = await app.request(
      '/api/voice/parse',
      { method: 'POST', headers: authHeader(), body: bigForm },
      TEST_ENV
    );
    expect(tooLargeRes.status).toBe(413);
  });

  it('POST /api/image/parse handles File upload via parseBody + MockImageParsingService and enforces MIME/size', async () => {
    const { app } = createTestHarness();

    const missingRes = await app.request(
      '/api/image/parse',
      { method: 'POST', headers: authHeader(), body: new FormData() },
      TEST_ENV
    );
    expect(missingRes.status).toBe(400);

    const badMimeForm = new FormData();
    badMimeForm.append('image', new File([new Uint8Array([1, 2, 3])], 'anim.gif', { type: 'image/gif' }));
    const badMimeRes = await app.request(
      '/api/image/parse',
      { method: 'POST', headers: authHeader(), body: badMimeForm },
      TEST_ENV
    );
    expect(badMimeRes.status).toBe(415);

    const bigForm = new FormData();
    bigForm.append(
      'image',
      new File([new Uint8Array(8 * 1024 * 1024 + 1)], 'huge.png', { type: 'image/png' })
    );
    const bigRes = await app.request(
      '/api/image/parse',
      { method: 'POST', headers: authHeader(), body: bigForm },
      TEST_ENV
    );
    expect(bigRes.status).toBe(413);

    const okForm = new FormData();
    okForm.append(
      'image',
      new File([new Uint8Array([137, 80, 78, 71])], 'struk.png', { type: 'image/png' })
    );
    const okRes = await app.request(
      '/api/image/parse',
      { method: 'POST', headers: authHeader(), body: okForm },
      TEST_ENV
    );
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as {
      isMock: boolean;
      type: string;
      category: string;
      occurred_on: string;
    };
    expect(okBody.isMock).toBe(true);
    expect(['INCOME', 'EXPENSE']).toContain(okBody.type);
    expect(okBody.occurred_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('supports full transaction CRUD, idempotency, 60s duplicate warning, optimistic locking, summary, delete, and restore', async () => {
    const { app } = createTestHarness();

    // 1. Validation error
    const invalidRes = await app.request(
      '/api/transactions',
      {
        method: 'POST',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation_id: 'not-a-uuid', type: 'EXPENSE', amount_idr: -10 }),
      },
      TEST_ENV
    );
    expect(invalidRes.status).toBe(400);

    // 2. Create transaction
    const op1 = '11111111-1111-4111-8111-111111111111';
    const createRes = await app.request(
      '/api/transactions',
      {
        method: 'POST',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation_id: op1,
          type: 'EXPENSE',
          amount_idr: 25000,
          category: 'Makan dan minum',
          occurred_on: '2026-10-15',
          description: 'Nasi padang',
          source: 'voice',
        }),
      },
      TEST_ENV
    );
    expect(createRes.status).toBe(201);
    const createdBody = (await createRes.json()) as {
      transaction: { id: string; version: number; amount_idr: number };
      isIdempotentReplay: boolean;
    };
    expect(createdBody.isIdempotentReplay).toBe(false);
    expect(createdBody.transaction.version).toBe(1);
    const txId = createdBody.transaction.id;

    // 3. Idempotent replay returns same tx
    const replayRes = await app.request(
      '/api/transactions',
      {
        method: 'POST',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation_id: op1,
          type: 'EXPENSE',
          amount_idr: 25000,
          category: 'Makan dan minum',
          occurred_on: '2026-10-15',
          description: 'Nasi padang',
          source: 'voice',
        }),
      },
      TEST_ENV
    );
    expect(replayRes.status).toBe(201);
    const replayBody = (await replayRes.json()) as {
      transaction: { id: string };
      isIdempotentReplay: boolean;
    };
    expect(replayBody.isIdempotentReplay).toBe(true);
    expect(replayBody.transaction.id).toBe(txId);

    // 4. 60-second duplicate check returns 409 unless confirm_duplicate is true
    const dupRes = await app.request(
      '/api/transactions',
      {
        method: 'POST',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation_id: '22222222-2222-4222-8222-222222222222',
          type: 'EXPENSE',
          amount_idr: 25000,
          category: 'Makan dan minum',
          occurred_on: '2026-10-15',
          description: 'Nasi padang',
        }),
      },
      TEST_ENV
    );
    expect(dupRes.status).toBe(409);
    const dupBody = (await dupRes.json()) as { code: string; isWarning: boolean };
    expect(dupBody.code).toBe('POSSIBLE_DUPLICATE');
    expect(dupBody.isWarning).toBe(true);

    // Confirm duplicate creates second row + add income & extra categories for summary
    const confirmDupRes = await app.request(
      '/api/transactions',
      {
        method: 'POST',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation_id: '33333333-3333-4333-8333-333333333333',
          type: 'EXPENSE',
          amount_idr: 25000,
          category: 'Makan dan minum',
          occurred_on: '2026-10-15',
          description: 'Nasi padang',
          confirm_duplicate: true,
        }),
      },
      TEST_ENV
    );
    expect(confirmDupRes.status).toBe(201);

    const incomeRes = await app.request(
      '/api/transactions',
      {
        method: 'POST',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation_id: '44444444-4444-4444-8444-444444444444',
          type: 'INCOME',
          amount_idr: 1000000,
          category: 'Gaji',
          occurred_on: '2026-10-10',
          description: 'Bonus',
        }),
      },
      TEST_ENV
    );
    expect(incomeRes.status).toBe(201);

    // 5. List & Recent & Summary
    const listRes = await app.request(
      '/api/transactions?month=2026-10&type=EXPENSE&limit=10&offset=0',
      { headers: authHeader() },
      TEST_ENV
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as Array<{ type: string }>;
    expect(listBody).toHaveLength(2);
    expect(listBody.every((t) => t.type === 'EXPENSE')).toBe(true);

    const recentRes = await app.request('/api/transactions/recent', { headers: authHeader() }, TEST_ENV);
    expect(recentRes.status).toBe(200);
    expect(((await recentRes.json()) as unknown[]).length).toBe(3);

    const summaryRes = await app.request(
      '/api/summary?month=2026-10',
      { headers: authHeader() },
      TEST_ENV
    );
    expect(summaryRes.status).toBe(200);
    const summary = (await summaryRes.json()) as {
      total_expense: number;
      total_income: number;
      net_balance: number;
      top_expense_categories: Array<{ category: string; total: number; percentage: number }>;
    };
    expect(summary.total_expense).toBe(50000);
    expect(summary.total_income).toBe(1000000);
    expect(summary.net_balance).toBe(950000);
    expect(summary.top_expense_categories[0]).toEqual({
      category: 'Makan dan minum',
      total: 50000,
      percentage: 100,
    });

    // 6. Update + Optimistic Concurrency Conflict
    const patchRes = await app.request(
      `/api/transactions/${txId}`,
      {
        method: 'PATCH',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ expected_version: 1, amount_idr: 30000 }),
      },
      TEST_ENV
    );
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()) as { version: number; amount_idr: number };
    expect(patched.version).toBe(2);
    expect(patched.amount_idr).toBe(30000);

    const conflictRes = await app.request(
      `/api/transactions/${txId}`,
      {
        method: 'PATCH',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ expected_version: 1, amount_idr: 35000 }),
      },
      TEST_ENV
    );
    expect(conflictRes.status).toBe(409);
    expect(((await conflictRes.json()) as { code: string }).code).toBe('VERSION_CONFLICT');

    // 7. Soft delete + restore
    const delRes = await app.request(
      `/api/transactions/${txId}`,
      { method: 'DELETE', headers: authHeader() },
      TEST_ENV
    );
    expect(delRes.status).toBe(200);

    const delAgainRes = await app.request(
      `/api/transactions/${txId}`,
      { method: 'DELETE', headers: authHeader() },
      TEST_ENV
    );
    expect(delAgainRes.status).toBe(404);

    const restoreRes = await app.request(
      `/api/transactions/${txId}/restore`,
      { method: 'POST', headers: authHeader() },
      TEST_ENV
    );
    expect(restoreRes.status).toBe(200);
    const restored = (await restoreRes.json()) as { transaction: { deleted_at: string | null } };
    expect(restored.transaction.deleted_at).toBeNull();
  });

  it('returns 404 JSON for unknown /api routes', async () => {
    const { app } = createTestHarness();
    const res = await app.request('/api/unknown-route', { headers: authHeader() }, TEST_ENV);
    expect(res.status).toBe(404);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe('Endpoint tidak ditemukan.');
  });
});

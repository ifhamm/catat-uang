import crypto from 'node:crypto';
import { test, expect } from '../fixtures/base.fixture';
import { getAppTodayDate } from '../utils/supabaseClient';

test.describe('Worker API contract, auth security, idempotency, and optimistic locking', () => {
  test('GET /health returns 200 with database up status @api', async ({ request }) => {
    const response = await request.get('/health');
    expect(response.status()).toBe(200);

    const body = (await response.json()) as { status: string; database: string; time: string };
    expect(body.status).toBe('ok');
    expect(body.database).toBe('up');
    expect(typeof body.time).toBe('string');
  });

  test('rejects unauthenticated requests to protected /api endpoints with 401 @api', async ({
    request,
  }) => {
    const summaryRes = await request.get('/api/summary');
    expect(summaryRes.status()).toBe(401);

    const listRes = await request.get('/api/transactions');
    expect(listRes.status()).toBe(401);

    const createRes = await request.post('/api/transactions', {
      data: {
        operation_id: crypto.randomUUID(),
        type: 'EXPENSE',
        amount_idr: 15_000,
        category: 'Makan dan minum',
        description: 'Unauthorized probe',
      },
    });
    expect(createRes.status()).toBe(401);
  });

  test('enforces idempotency replay via operation_id and rejects duplicate creates within 60s with 409 @api', async ({
    request,
    e2eData,
  }) => {
    const token = await e2eData.getAccessToken();
    const headers = { Authorization: `Bearer ${token}` };
    const operationId = crypto.randomUUID();
    const description = e2eData.tagDescription('API idempotency check');

    const payload = {
      operation_id: operationId,
      type: 'EXPENSE' as const,
      amount_idr: 42_000,
      category: 'Makan dan minum',
      occurred_on: getAppTodayDate(),
      description,
      source: 'manual' as const,
    };

    // First create must succeed with isIdempotentReplay: false
    const firstRes = await request.post('/api/transactions', { headers, data: payload });
    expect(firstRes.status()).toBe(201);
    const firstBody = (await firstRes.json()) as {
      transaction: { id: string; amount_idr: number; version: number };
      isIdempotentReplay: boolean;
    };
    expect(firstBody.isIdempotentReplay).toBe(false);
    expect(firstBody.transaction.amount_idr).toBe(42_000);
    e2eData.trackTransactionId(firstBody.transaction.id);

    // Replaying with the exact same operation_id must return the same transaction without duplicating
    const replayRes = await request.post('/api/transactions', { headers, data: payload });
    expect(replayRes.status()).toBe(201);
    const replayBody = (await replayRes.json()) as {
      transaction: { id: string };
      isIdempotentReplay: boolean;
    };
    expect(replayBody.isIdempotentReplay).toBe(true);
    expect(replayBody.transaction.id).toBe(firstBody.transaction.id);

    // A different operation_id with identical fields within 60s must return 409 POSSIBLE_DUPLICATE
    const duplicateRes = await request.post('/api/transactions', {
      headers,
      data: {
        ...payload,
        operation_id: crypto.randomUUID(),
      },
    });
    expect(duplicateRes.status()).toBe(409);
    const duplicateBody = (await duplicateRes.json()) as {
      code: string;
      isWarning: boolean;
    };
    expect(duplicateBody.code).toBe('POSSIBLE_DUPLICATE');
    expect(duplicateBody.isWarning).toBe(true);
  });

  test('enforces optimistic concurrency locking (409 VERSION_CONFLICT) and supports soft-delete + restore @api', async ({
    request,
    e2eData,
  }) => {
    const token = await e2eData.getAccessToken();
    const headers = { Authorization: `Bearer ${token}` };

    const seeded = await e2eData.seedTransaction({
      type: 'EXPENSE',
      amount_idr: 30_000,
      category: 'Transportasi',
      description: 'API optimistic lock seed',
    });

    // Update with current expected_version (1) succeeds and increments version to 2
    const updateRes = await request.patch(`/api/transactions/${seeded.id}`, {
      headers,
      data: {
        expected_version: 1,
        amount_idr: 55_000,
        operation_id: crypto.randomUUID(),
      },
    });
    expect(updateRes.status()).toBe(200);
    const updated = (await updateRes.json()) as { amount_idr: number; version: number };
    expect(updated.amount_idr).toBe(55_000);
    expect(updated.version).toBe(2);

    // Stale update with outdated expected_version (1) must fail with 409 VERSION_CONFLICT
    const conflictRes = await request.patch(`/api/transactions/${seeded.id}`, {
      headers,
      data: {
        expected_version: 1,
        amount_idr: 99_000,
        operation_id: crypto.randomUUID(),
      },
    });
    expect(conflictRes.status()).toBe(409);
    const conflictBody = (await conflictRes.json()) as { code: string };
    expect(conflictBody.code).toBe('VERSION_CONFLICT');

    // Soft-delete sets deleted_at and bumps version to 3
    const deleteRes = await request.delete(`/api/transactions/${seeded.id}`, { headers });
    expect(deleteRes.status()).toBe(200);
    const deleteBody = (await deleteRes.json()) as {
      transaction: { deleted_at: string | null; version: number };
    };
    expect(deleteBody.transaction.deleted_at).not.toBeNull();
    expect(deleteBody.transaction.version).toBe(3);

    // Restore within 7-day window clears deleted_at and bumps version to 4
    const restoreRes = await request.post(`/api/transactions/${seeded.id}/restore`, { headers });
    expect(restoreRes.status()).toBe(200);
    const restoreBody = (await restoreRes.json()) as {
      transaction: { deleted_at: string | null; version: number };
    };
    expect(restoreBody.transaction.deleted_at).toBeNull();
    expect(restoreBody.transaction.version).toBe(4);
  });
});

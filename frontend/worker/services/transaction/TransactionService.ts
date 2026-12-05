import type { DbClient } from '../../db';
import { currentMonth, toDateOnly, todayDateOnly } from '../../utils/date';
import type { MonthSummary, Transaction } from './types';

function nextMonthStart(monthStr: string): string {
  const [yearStr, monStr] = monthStr.split('-');
  const year = Number(yearStr);
  const mon = Number(monStr);
  if (mon === 12) {
    return `${year + 1}-01-01`;
  }
  return `${year}-${String(mon + 1).padStart(2, '0')}-01`;
}

export class TransactionService {
  /**
   * Create a new transaction with Idempotency & 60s duplicate check
   */
  static async create(
    db: DbClient,
    userId: string,
    data: {
      operation_id: string;
      type: 'INCOME' | 'EXPENSE';
      amount_idr: number;
      category: string;
      occurred_on?: string | undefined;
      description?: string | null | undefined;
      source?: 'voice' | 'text' | 'manual' | 'image' | undefined;
      confirm_duplicate?: boolean | undefined;
    }
  ): Promise<{ transaction: Transaction; isIdempotentReplay: boolean }> {
    // 1. Idempotency Check: FR05, FR11, Bagian 8 & 10
    const { data: existingOp, error: opErr } = await db
      .from('operations')
      .select('result_id')
      .eq('user_id', userId)
      .eq('operation_id', data.operation_id)
      .maybeSingle();

    if (opErr) {
      throw new Error(opErr.message);
    }

    if (existingOp?.result_id) {
      const { data: existingTx, error: txErr } = await db
        .from('transactions')
        .select('*')
        .eq('id', existingOp.result_id)
        .eq('user_id', userId)
        .maybeSingle();

      if (txErr) {
        throw new Error(txErr.message);
      }

      if (existingTx) {
        return {
          transaction: this.formatRow(existingTx),
          isIdempotentReplay: true,
        };
      }
    }

    // 2. 60-Second Duplicate Warning: PRD Bagian 8
    if (!data.confirm_duplicate) {
      const cutoff = new Date(Date.now() - 60_000).toISOString();
      const { data: candidates, error: dupErr } = await db
        .from('transactions')
        .select('id, description')
        .eq('user_id', userId)
        .eq('type', data.type)
        .eq('amount_idr', data.amount_idr)
        .is('deleted_at', null)
        .gt('created_at', cutoff);

      if (dupErr) {
        throw new Error(dupErr.message);
      }

      const targetDesc = data.description || '';
      const hasDup = (candidates ?? []).some((row) => (row.description ?? '') === targetDesc);

      if (hasDup) {
        const err: any = new Error(
          'Transaksi serupa baru saja dicatat kurang dari 60 detik lalu. Konfirmasi jika benar-benar ingin mencatat ulang.'
        );
        err.code = 'POSSIBLE_DUPLICATE';
        err.statusCode = 409;
        throw err;
      }
    }

    const occurredOn = data.occurred_on || todayDateOnly();
    const source = data.source || 'manual';

    const { data: createdTx, error: insertErr } = await db
      .from('transactions')
      .insert({
        user_id: userId,
        type: data.type,
        amount_idr: data.amount_idr,
        currency: 'IDR',
        occurred_on: occurredOn,
        category: data.category,
        description: data.description || null,
        source,
        version: 1,
      })
      .select('*')
      .single();

    if (insertErr || !createdTx) {
      throw new Error(insertErr?.message || 'Failed to create transaction');
    }

    // Save operation record; roll back created transaction on failure
    const { error: opInsertErr } = await db.from('operations').insert({
      user_id: userId,
      operation_id: data.operation_id,
      action: 'create_transaction',
      result_id: createdTx.id,
      status: 'completed',
    });

    if (opInsertErr) {
      await db.from('transactions').delete().eq('id', createdTx.id).eq('user_id', userId);
      throw new Error(opInsertErr.message);
    }

    return {
      transaction: this.formatRow(createdTx),
      isIdempotentReplay: false,
    };
  }

  /**
   * List transactions with month & type filters
   */
  static async list(
    db: DbClient,
    userId: string,
    filters?: {
      month?: string | undefined;
      type?: 'INCOME' | 'EXPENSE' | undefined;
      limit?: number | undefined;
      offset?: number | undefined;
    }
  ): Promise<Transaction[]> {
    const limit = filters?.limit || 50;
    const offset = filters?.offset || 0;

    let query = db
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null);

    if (filters?.month) {
      query = query
        .gte('occurred_on', `${filters.month}-01`)
        .lt('occurred_on', nextMonthStart(filters.month));
    }

    if (filters?.type) {
      query = query.eq('type', filters.type);
    }

    const { data, error } = await query
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []).map((row) => this.formatRow(row));
  }

  /**
   * Get 3 most recent transactions for Home screen
   */
  static async getRecent(db: DbClient, userId: string): Promise<Transaction[]> {
    const { data, error } = await db
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(3);

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []).map((row) => this.formatRow(row));
  }

  /**
   * Monthly Summary: PRD Bagian 6 & 10
   */
  static async getSummary(
    db: DbClient,
    userId: string,
    monthStr?: string
  ): Promise<MonthSummary> {
    const targetMonth = monthStr || currentMonth(); // YYYY-MM
    const startDate = `${targetMonth}-01`;
    const endDate = nextMonthStart(targetMonth);

    const { data, error } = await db
      .from('transactions')
      .select('type, category, amount_idr')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .gte('occurred_on', startDate)
      .lt('occurred_on', endDate);

    if (error) {
      throw new Error(error.message);
    }

    let totalExpense = 0;
    let totalIncome = 0;
    const categoryTotals = new Map<string, number>();

    for (const row of data ?? []) {
      const amount = Number(row.amount_idr || 0);
      if (row.type === 'EXPENSE') {
        totalExpense += amount;
        const cat = String(row.category);
        categoryTotals.set(cat, (categoryTotals.get(cat) ?? 0) + amount);
      } else if (row.type === 'INCOME') {
        totalIncome += amount;
      }
    }

    const sortedCategories = Array.from(categoryTotals.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    const topCategories: Array<{ category: string; total: number; percentage: number }> = [];
    let topSum = 0;

    for (let i = 0; i < Math.min(5, sortedCategories.length); i++) {
      const entry = sortedCategories[i]!;
      topSum += entry.total;
      topCategories.push({
        category: entry.category,
        total: entry.total,
        percentage: totalExpense > 0 ? Math.round((entry.total / totalExpense) * 100) : 0,
      });
    }

    if (sortedCategories.length > 5 && totalExpense > topSum) {
      const otherTotal = totalExpense - topSum;
      topCategories.push({
        category: 'Lainnya',
        total: otherTotal,
        percentage: totalExpense > 0 ? Math.round((otherTotal / totalExpense) * 100) : 0,
      });
    }

    return {
      period: targetMonth,
      total_expense: totalExpense,
      total_income: totalIncome,
      net_balance: totalIncome - totalExpense,
      top_expense_categories: topCategories,
    };
  }

  /**
   * Update transaction with Optimistic Concurrency versioning
   */
  static async update(
    db: DbClient,
    userId: string,
    id: string,
    data: {
      expected_version: number;
      type?: 'INCOME' | 'EXPENSE' | undefined;
      amount_idr?: number | undefined;
      category?: string | undefined;
      occurred_on?: string | undefined;
      description?: string | null | undefined;
      operation_id?: string | undefined;
    }
  ): Promise<Transaction> {
    const { data: current, error: fetchErr } = await db
      .from('transactions')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .maybeSingle();

    if (fetchErr) {
      throw new Error(fetchErr.message);
    }

    if (!current) {
      const err: any = new Error('Transaksi tidak ditemukan atau telah dihapus.');
      err.statusCode = 404;
      throw err;
    }

    // Optimistic concurrency check
    if (current.version !== data.expected_version) {
      const err: any = new Error('Konflik versi: Transaksi telah diperbarui dari sesi lain.');
      err.code = 'VERSION_CONFLICT';
      err.statusCode = 409;
      throw err;
    }

    const newType = data.type || current.type;
    const newAmount = data.amount_idr || current.amount_idr;
    const newCategory = data.category || current.category;
    const newOccurredOn = data.occurred_on || current.occurred_on;
    const newDesc = data.description !== undefined ? data.description : current.description;

    const { data: updatedTx, error: updateErr } = await db
      .from('transactions')
      .update({
        type: newType,
        amount_idr: newAmount,
        category: newCategory,
        occurred_on: newOccurredOn,
        description: newDesc,
        version: current.version + 1,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('user_id', userId)
      .eq('version', data.expected_version)
      .is('deleted_at', null)
      .select('*')
      .maybeSingle();

    if (updateErr) {
      throw new Error(updateErr.message);
    }

    if (!updatedTx) {
      const err: any = new Error('Konflik versi: Transaksi telah diperbarui dari sesi lain.');
      err.code = 'VERSION_CONFLICT';
      err.statusCode = 409;
      throw err;
    }

    if (data.operation_id) {
      const { error: opErr } = await db.from('operations').upsert(
        {
          user_id: userId,
          operation_id: data.operation_id,
          action: 'update_transaction',
          result_id: id,
          status: 'completed',
        },
        { onConflict: 'user_id,operation_id', ignoreDuplicates: true }
      );
      if (opErr) {
        throw new Error(opErr.message);
      }
    }

    return this.formatRow(updatedTx);
  }

  /**
   * Soft Delete Transaction
   */
  static async delete(db: DbClient, userId: string, id: string): Promise<Transaction> {
    const { data: current, error: fetchErr } = await db
      .from('transactions')
      .select('id, version')
      .eq('id', id)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .maybeSingle();

    if (fetchErr) {
      throw new Error(fetchErr.message);
    }

    if (!current) {
      const err: any = new Error('Transaksi tidak ditemukan atau sudah dihapus.');
      err.statusCode = 404;
      throw err;
    }

    const nowIso = new Date().toISOString();
    const { data: deletedTx, error: delErr } = await db
      .from('transactions')
      .update({
        deleted_at: nowIso,
        version: current.version + 1,
        updated_at: nowIso,
      })
      .eq('id', id)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .select('*')
      .maybeSingle();

    if (delErr) {
      throw new Error(delErr.message);
    }

    if (!deletedTx) {
      const err: any = new Error('Transaksi tidak ditemukan atau sudah dihapus.');
      err.statusCode = 404;
      throw err;
    }

    return this.formatRow(deletedTx);
  }

  /**
   * Restore Transaction (within 7 days)
   */
  static async restore(db: DbClient, userId: string, id: string): Promise<Transaction> {
    const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { data: current, error: fetchErr } = await db
      .from('transactions')
      .select('id, version')
      .eq('id', id)
      .eq('user_id', userId)
      .not('deleted_at', 'is', null)
      .gte('deleted_at', cutoff)
      .maybeSingle();

    if (fetchErr) {
      throw new Error(fetchErr.message);
    }

    if (!current) {
      const err: any = new Error(
        'Transaksi tidak ditemukan atau batas waktu pemulihan 7 hari telah lewat.'
      );
      err.statusCode = 404;
      throw err;
    }

    const { data: restoredTx, error: restoreErr } = await db
      .from('transactions')
      .update({
        deleted_at: null,
        version: current.version + 1,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('user_id', userId)
      .not('deleted_at', 'is', null)
      .select('*')
      .maybeSingle();

    if (restoreErr) {
      throw new Error(restoreErr.message);
    }

    if (!restoredTx) {
      const err: any = new Error(
        'Transaksi tidak ditemukan atau batas waktu pemulihan 7 hari telah lewat.'
      );
      err.statusCode = 404;
      throw err;
    }

    return this.formatRow(restoredTx);
  }

  private static formatRow(row: any): Transaction {
    return {
      id: row.id,
      user_id: row.user_id,
      type: row.type,
      amount_idr: Number(row.amount_idr),
      currency: row.currency,
      occurred_on: toDateOnly(row.occurred_on),
      category: row.category,
      description: row.description,
      source: row.source,
      version: row.version,
      created_at: new Date(row.created_at).toISOString(),
      updated_at: new Date(row.updated_at).toISOString(),
      deleted_at: row.deleted_at ? new Date(row.deleted_at).toISOString() : null,
    };
  }
}

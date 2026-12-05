import React, { useState } from 'react';
import {
  DraftTransaction,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TransactionType,
} from '../types';
import {
  X,
  ArrowDownRight,
  ArrowUpRight,
  AlertTriangle,
  Check,
  Loader2,
  Calendar,
  Tag,
  FileText,
} from 'lucide-react';

interface TransactionDraftModalProps {
  draft: DraftTransaction;
  isOpen: boolean;
  onClose: () => void;
  onSave: (finalData: {
    type: TransactionType;
    amount_idr: number;
    category: string;
    occurred_on: string;
    description: string;
    source: 'voice' | 'text' | 'manual' | 'image';
    confirm_duplicate?: boolean;
  }) => Promise<void>;
}

export const TransactionDraftModal: React.FC<TransactionDraftModalProps> = ({
  draft,
  isOpen,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<TransactionType>(draft.type);
  const [amountStr, setAmountStr] = useState<string>(
    draft.amount_idr ? String(draft.amount_idr) : ''
  );
  const [category, setCategory] = useState<string>(draft.category);
  const [occurredOn, setOccurredOn] = useState<string>(
    draft.occurred_on || new Date().toISOString().slice(0, 10)
  );
  const [description, setDescription] = useState<string>(draft.description || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentCategories = type === 'EXPENSE' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const numAmount = parseInt(amountStr.replace(/\D/g, ''), 10) || 0;
  const isHighAmount = numAmount >= 10_000_000;

  const titleBySource: Record<string, string> = {
    voice: 'Draf dari suara',
    text: 'Draf dari tulisan',
    image: 'Draf dari tangkapan layar',
    manual: 'Catatan baru',
  };

  const handleTypeChange = (newType: TransactionType) => {
    setType(newType);
    if (newType === 'EXPENSE' && !EXPENSE_CATEGORIES.includes(category as any)) {
      setCategory('Makan dan minum');
    } else if (newType === 'INCOME' && !INCOME_CATEGORIES.includes(category as any)) {
      setCategory('Gaji');
    }
  };

  const handleSubmit = async () => {
    if (numAmount <= 0) {
      setErrorMsg('Nominal transaksi harus lebih dari Rp0');
      return;
    }
    if (numAmount > 1_000_000_000_000) {
      setErrorMsg('Nominal melebihi batas maksimal Rp1 triliun');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg(null);
      await onSave({
        type,
        amount_idr: numAmount,
        category,
        occurred_on: occurredOn,
        description: description.trim(),
        source: draft.source,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menyimpan transaksi');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-ink/35 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-draft-modal-title"
        className="sheet w-full max-w-md rounded-t-2xl sm:rounded-2xl border-t sm:border border-line max-h-[92vh] flex flex-col overflow-hidden animate-slide-up text-ink"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <div>
            <h2
              id="tx-draft-modal-title"
              className="text-[15px] font-bold text-ink tracking-tight"
            >
              {titleBySource[draft.source] || 'Periksa catatan'}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Pastikan nominal dan detailnya sudah benar
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-full bg-paper-2 hover:bg-line active:scale-[0.98] flex items-center justify-center text-muted hover:text-ink transition-[background-color,color,transform] duration-[140ms]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {draft.notes && (
            <div className="p-3 bg-honey-soft border border-honey/25 rounded-[10px] text-xs text-honey flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{draft.notes}</span>
            </div>
          )}

          {/* Type Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-paper-2 rounded-[10px]">
            <button
              type="button"
              onClick={() => handleTypeChange('EXPENSE')}
              className={`min-h-[40px] flex items-center justify-center py-2 rounded-[10px] font-bold text-xs transition-colors duration-[140ms] ${
                type === 'EXPENSE'
                  ? 'bg-card text-clay-deep border border-line'
                  : 'text-muted hover:text-ink border border-transparent'
              }`}
            >
              <ArrowDownRight className="w-4 h-4 mr-1.5" aria-hidden="true" />
              <span>Pengeluaran</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('INCOME')}
              className={`min-h-[40px] flex items-center justify-center py-2 rounded-[10px] font-bold text-xs transition-colors duration-[140ms] ${
                type === 'INCOME'
                  ? 'bg-card text-sage-deep border border-line'
                  : 'text-muted hover:text-ink border border-transparent'
              }`}
            >
              <ArrowUpRight className="w-4 h-4 mr-1.5" aria-hidden="true" />
              <span>Pemasukan</span>
            </button>
          </div>

          {/* Nominal */}
          <div className="text-center py-4 px-4 bg-paper rounded-[10px] border border-line">
            <label htmlFor="tx-amount" className="text-xs font-medium text-muted block mb-1">
              Nominal
            </label>
            <div className="flex items-center justify-center gap-1.5">
              <span className="text-lg font-semibold text-muted">Rp</span>
              <input
                id="tx-amount"
                type="text"
                inputMode="numeric"
                value={numAmount > 0 ? numAmount.toLocaleString('id-ID') : ''}
                onChange={(e) => setAmountStr(e.target.value.replace(/\D/g, ''))}
                placeholder="0"
                className="text-3xl sm:text-4xl font-bold text-ink max-w-[260px] text-center bg-transparent border-b border-line focus:border-sage rounded-[10px] px-1 tabular-nums tracking-tight"
                autoFocus={!draft.amount_idr}
              />
            </div>

            {isHighAmount && (
              <div className="mt-3 inline-flex items-center text-xs font-semibold px-3 py-1 bg-honey-soft text-honey rounded-full">
                <AlertTriangle className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                <span>Nominal besar: Rp{numAmount.toLocaleString('id-ID')}</span>
              </div>
            )}
          </div>

          {/* Category */}
          <div>
            <span className="text-[13px] font-semibold text-ink-soft flex items-center gap-1.5 mb-2.5">
              <Tag className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
              <span>Kategori</span>
            </span>
            <div className="flex flex-wrap gap-2">
              {currentCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[34px] px-3 py-1.5 rounded-full text-xs font-semibold active:scale-[0.98] transition-[background-color,color,transform] duration-[140ms] ${
                    category === cat
                      ? 'bg-sage text-white border border-sage'
                      : 'bg-paper border border-line text-ink-soft hover:bg-paper-2'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Date */}
          <div>
            <label
              htmlFor="tx-date"
              className="text-[13px] font-semibold text-ink-soft flex items-center gap-1.5 mb-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
              <span>Tanggal kejadian</span>
            </label>
            <input
              id="tx-date"
              type="date"
              value={occurredOn}
              onChange={(e) => setOccurredOn(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-paper border border-line rounded-[10px] text-sm text-ink focus:border-sage tabular-nums"
            />
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="tx-desc"
              className="text-[13px] font-semibold text-ink-soft flex items-center gap-1.5 mb-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
              <span>Keterangan</span>
            </label>
            <input
              id="tx-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: makan siang warteg, gaji bulan ini…"
              className="w-full px-3.5 py-2.5 bg-paper border border-line rounded-[10px] text-sm text-ink placeholder-muted focus:border-sage"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-clay-soft border border-clay/25 rounded-[10px] text-xs font-medium text-clay-deep"
            >
              {errorMsg}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4 border-t border-line grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full min-h-[44px] py-3 rounded-[10px] border border-line bg-card text-ink-soft font-bold text-xs hover:bg-paper-2 active:scale-[0.98] transition-[background-color,transform] duration-[140ms] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full min-h-[44px] py-3 rounded-[10px] bg-sage hover:bg-sage-deep text-white font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition-[background-color,transform] duration-[140ms] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Simpan transaksi</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

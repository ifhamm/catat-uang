import React, { useState } from 'react';
import { X, Edit3, ArrowRight, Loader2, TrendingDown, TrendingUp } from 'lucide-react';
import { api } from '../services/api';
import { DraftTransaction } from '../types';

interface QuickTextInputModalProps {
  isOpen: boolean;
  onClose: () => void;
  onParsed: (draft: DraftTransaction) => void;
}

export const QuickTextInputModal: React.FC<QuickTextInputModalProps> = ({
  isOpen,
  onClose,
  onParsed,
}) => {
  const [activeType, setActiveType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleParse = async () => {
    if (!text.trim()) {
      setErrorMsg('Tulis dulu catatannya.');
      return;
    }

    try {
      setIsLoading(true);
      setErrorMsg(null);
      const draft = await api.parseText(text.trim());
      draft.type = activeType;
      if (activeType === 'INCOME' && draft.category === 'Makan dan minum') {
        draft.category = 'Gaji';
      }
      onParsed(draft);
      setText('');
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Teks belum bisa dibaca.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualForm = () => {
    onParsed({
      type: activeType,
      amount_idr: null,
      category: activeType === 'INCOME' ? 'Gaji' : 'Makan dan minum',
      occurred_on: new Date().toISOString().slice(0, 10),
      description: '',
      source: 'manual',
    });
    onClose();
  };

  const expenseExamples = [
    'Makan siang 25rb',
    'Bensin 30.000',
    'Kopi 18k',
    'Tagihan listrik 150rb',
  ];

  const incomeExamples = [
    'Gajian 5 juta',
    'Penghasilan freelance 2.5jt',
    'Bonus 1.500.000',
    'Dapat transfer 500rb',
  ];

  const currentExamples = activeType === 'INCOME' ? incomeExamples : expenseExamples;

  return (
    <div className="fixed inset-0 bg-ink/35 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-text-modal-title"
        className="sheet w-full max-w-md rounded-t-2xl sm:rounded-2xl border-t sm:border border-line p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 flex flex-col overflow-hidden animate-slide-up text-ink"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2
              id="quick-text-modal-title"
              className="text-[15px] font-bold text-ink tracking-tight"
            >
              Ketik singkat
            </h2>
            <p className="text-xs text-muted mt-0.5">Tulis santai saja, seperti bicara</p>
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

        {/* Type Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-paper-2 rounded-[10px] mb-4">
          <button
            type="button"
            onClick={() => setActiveType('EXPENSE')}
            className={`min-h-[38px] flex items-center justify-center py-2 rounded-[10px] font-semibold text-xs transition-colors duration-[140ms] ${
              activeType === 'EXPENSE'
                ? 'bg-card text-clay-deep border border-line'
                : 'text-muted hover:text-ink border border-transparent'
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
            <span>Pengeluaran</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveType('INCOME')}
            className={`min-h-[38px] flex items-center justify-center py-2 rounded-[10px] font-semibold text-xs transition-colors duration-[140ms] ${
              activeType === 'INCOME'
                ? 'bg-card text-sage-deep border border-line'
                : 'text-muted hover:text-ink border border-transparent'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
            <span>Pemasukan</span>
          </button>
        </div>

        {/* Input */}
        <div className="space-y-3">
          <textarea
            aria-label="Catatan transaksi"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleParse();
              }
            }}
            placeholder={
              activeType === 'INCOME'
                ? 'misalnya: gajian lima juta, bonus 1 juta…'
                : 'misalnya: makan dua puluh ribu, kopi 15rb…'
            }
            rows={3}
            className="w-full p-3.5 bg-paper border border-line rounded-[10px] text-sm text-ink placeholder-muted focus:border-sage transition-colors duration-[140ms] resize-none"
            autoFocus
          />

          {errorMsg && (
            <div
              role="alert"
              className="text-xs font-medium text-clay-deep bg-clay-soft p-2.5 rounded-[10px]"
            >
              {errorMsg}
            </div>
          )}

          {/* Quick Examples */}
          <div>
            <div className="text-xs font-medium text-muted mb-1.5">Contoh cepat</div>
            <div className="flex flex-wrap gap-1.5">
              {currentExamples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setText(ex)}
                  className="px-2.5 py-1 bg-paper border border-line hover:bg-paper-2 active:scale-[0.98] text-ink-soft text-xs rounded-full transition-[background-color,transform] duration-[140ms]"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleParse}
            disabled={isLoading || !text.trim()}
            className="w-full min-h-[44px] py-3 bg-sage hover:bg-sage-deep active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm rounded-[10px] flex items-center justify-center gap-2 transition-[background-color,transform] duration-[140ms] mt-1"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <span>Periksa catatan</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={handleManualForm}
              className="min-h-[40px] px-2 text-xs text-ink-soft font-semibold hover:text-sage-deep active:scale-[0.98] inline-flex items-center gap-1.5 transition-colors duration-[140ms]"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Isi manual tanpa bantuan parser</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

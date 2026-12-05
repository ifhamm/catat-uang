import React from 'react';
import { MonthSummary, Transaction } from '../types';
import {
  Mic,
  Square,
  Loader2,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  TrendingUp,
  Keyboard,
  Image,
  Calendar,
} from 'lucide-react';
import { formatDayMonth, formatRupiah } from '../utils/format';

interface HomeViewProps {
  summary: MonthSummary | null;
  recentTransactions: Transaction[];
  currentMonth: string; // YYYY-MM
  onChangeMonth: (newMonth: string) => void;
  recorderStatus: 'IDLE' | 'RECORDING' | 'PROCESSING' | 'SUCCESS' | 'ERROR';
  recorderError?: string;
  onMicClick: () => void;
  onQuickTextClick: () => void;
  onImageClick: () => void;
  isParsingImage?: boolean;
  imageError?: string | null;
  onQuickIncome: () => void;
  onQuickExpense: () => void;
  onSelectTransaction?: (tx: Transaction) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  summary,
  recentTransactions,
  currentMonth,
  onChangeMonth,
  recorderStatus,
  recorderError,
  onMicClick,
  onQuickTextClick,
  onImageClick,
  isParsingImage,
  imageError,
  onQuickIncome,
  onQuickExpense,
  onSelectTransaction,
}) => {
  const formatMonthTitle = (monthStr: string) => {
    const [year, month] = monthStr.split('-');
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  };

  const handlePrevMonth = () => {
    const [year, month] = currentMonth.split('-').map(Number);
    const date = new Date(year, month - 2, 1);
    const newStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    onChangeMonth(newStr);
  };

  const handleNextMonth = () => {
    const [year, month] = currentMonth.split('-').map(Number);
    const date = new Date(year, month, 1);
    const newStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    onChangeMonth(newStr);
  };

  const totalExpense = summary?.total_expense || 0;
  const totalIncome = summary?.total_income || 0;
  const netBalance = summary?.net_balance || 0;

  return (
    <div className="space-y-4 pb-28">
      {/* Month Navigation */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={handlePrevMonth}
          aria-label="Bulan sebelumnya"
          className="w-10 h-10 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-paper-2 active:scale-[0.98] transition-[background-color,color,transform] duration-[140ms]"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>
        <span className="text-sm font-semibold text-ink capitalize min-w-[10rem] text-center">
          {formatMonthTitle(currentMonth)}
        </span>
        <button
          type="button"
          onClick={handleNextMonth}
          aria-label="Bulan berikutnya"
          className="w-10 h-10 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-paper-2 active:scale-[0.98] transition-[background-color,color,transform] duration-[140ms]"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Monthly Summary — grounded ledger card */}
      <section aria-label="Ringkasan bulan ini" className="paper-card rounded-2xl p-5">
        <div role="group" aria-label="Pengeluaran bulan ini">
          <span className="text-[13px] font-medium text-muted">Pengeluaran bulan ini</span>

          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-base font-semibold text-muted">Rp</span>
            <span className="text-[2rem] leading-[1.1] font-bold text-ink tabular-nums tracking-tight">
              {totalExpense.toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        {/* Income & Balance separated by hairline rule */}
        <div className="grid grid-cols-2 mt-4 pt-4 border-t border-line">
          <div role="group" aria-label="Pemasukan" className="pr-3.5 border-r border-line">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sage-deep">
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pemasukan</span>
            </div>
            <div className="text-sm font-bold text-ink mt-1 tabular-nums">
              {formatRupiah(totalIncome)}
            </div>
          </div>

          <div role="group" aria-label="Selisih" className="pl-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Selisih</span>
            </div>
            <div
              className={`text-sm font-bold mt-1 tabular-nums ${
                netBalance >= 0 ? 'text-sage-deep' : 'text-clay-deep'
              }`}
            >
              {netBalance < 0 ? '-' : ''}
              {formatRupiah(Math.abs(netBalance))}
            </div>
          </div>
        </div>

        {/* Top Categories */}
        {summary && summary.top_expense_categories.length > 0 && (
          <div className="mt-4 pt-3.5 border-t border-line">
            <span className="text-xs font-medium text-muted block mb-2">Kategori terbesar</span>
            <div className="flex flex-wrap gap-1.5">
              {summary.top_expense_categories.slice(0, 3).map((cat) => (
                <span
                  key={cat.category}
                  className="inline-flex items-center gap-1.5 text-xs bg-paper border border-line px-2.5 py-1 rounded-full text-ink-soft"
                >
                  <span>{cat.category}</span>
                  <span className="text-muted tabular-nums">
                    Rp{cat.total.toLocaleString('id-ID')}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Quick Add Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onQuickIncome}
          className="min-h-[44px] flex items-center justify-center gap-2 py-3 px-3.5 bg-card hover:bg-sage-soft border border-line rounded-[10px] text-sage-deep font-bold text-[13px] active:scale-[0.98] transition-[background-color,transform] duration-[140ms]"
        >
          <TrendingUp className="w-4 h-4" aria-hidden="true" />
          <span>Catat pemasukan</span>
        </button>

        <button
          type="button"
          onClick={onQuickExpense}
          className="min-h-[44px] flex items-center justify-center gap-2 py-3 px-3.5 bg-card hover:bg-clay-soft border border-line rounded-[10px] text-clay-deep font-bold text-[13px] active:scale-[0.98] transition-[background-color,transform] duration-[140ms]"
        >
          <TrendingDown className="w-4 h-4" aria-hidden="true" />
          <span>Catat pengeluaran</span>
        </button>
      </div>

      {/* Voice Card — flat stationery, no gradient wash or glow */}
      <div className="paper-card rounded-2xl px-5 pt-7 pb-5 flex flex-col items-center text-center">
        {/* Mic Button */}
        <div className="relative">
          {recorderStatus === 'RECORDING' && (
            <span
              aria-hidden="true"
              className="absolute -inset-2.5 rounded-full bg-clay/20 pulse-soft pointer-events-none"
            />
          )}

          <button
            type="button"
            onClick={onMicClick}
            disabled={recorderStatus === 'PROCESSING'}
            aria-label={recorderStatus === 'RECORDING' ? 'Hentikan rekaman' : 'Rekam suara'}
            className={`relative z-10 w-[72px] h-[72px] rounded-full flex items-center justify-center border border-ink/10 transition-[background-color,transform] duration-[220ms] active:scale-[0.98] disabled:cursor-wait ${
              recorderStatus === 'RECORDING'
                ? 'bg-clay hover:bg-clay-deep text-white'
                : recorderStatus === 'PROCESSING'
                  ? 'bg-paper-2 text-muted'
                  : 'bg-sage hover:bg-sage-deep text-white'
            }`}
          >
            {recorderStatus === 'RECORDING' ? (
              <Square className="w-6 h-6 fill-current" aria-hidden="true" />
            ) : recorderStatus === 'PROCESSING' ? (
              <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
            ) : (
              <Mic className="w-7 h-7" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Status Text */}
        <div className="mt-4">
          {recorderStatus === 'RECORDING' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-1.5 h-6" aria-hidden="true">
                <span className="w-1 bg-clay rounded-full soundwave-bar-1" />
                <span className="w-1 bg-clay rounded-full soundwave-bar-2" />
                <span className="w-1 bg-clay rounded-full soundwave-bar-3" />
                <span className="w-1 bg-clay rounded-full soundwave-bar-4" />
                <span className="w-1 bg-clay rounded-full soundwave-bar-5" />
              </div>
              <div className="text-[13px] font-semibold text-clay-deep">
                Mendengarkan… ketuk lagi untuk berhenti
              </div>
            </div>
          ) : recorderStatus === 'PROCESSING' ? (
            <div className="text-[13px] font-semibold text-muted">Membaca catatanmu…</div>
          ) : (
            <div>
              <div className="text-[15px] font-bold text-ink">Ketuk untuk mulai bicara</div>
              <p className="text-xs text-muted mt-1">
                Contoh: “makan nasi padang dua puluh lima ribu”
              </p>
            </div>
          )}
        </div>

        {recorderError && (
          <div
            role="alert"
            className="mt-3 text-xs font-medium text-clay-deep bg-clay-soft px-3 py-1.5 rounded-[10px]"
          >
            {recorderError}
          </div>
        )}

        {/* Quick Text & Screenshot */}
        <div className="mt-5 pt-4 border-t border-line w-full">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onQuickTextClick}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-[10px] text-[13px] font-semibold text-ink-soft bg-paper hover:bg-paper-2 border border-line active:scale-[0.98] transition-[background-color,transform] duration-[140ms]"
            >
              <Keyboard className="w-4 h-4 text-muted" aria-hidden="true" />
              <span>Ketik saja</span>
            </button>
            <button
              type="button"
              onClick={onImageClick}
              disabled={isParsingImage}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-[10px] text-[13px] font-semibold text-ink-soft bg-paper hover:bg-paper-2 border border-line active:scale-[0.98] transition-[background-color,transform] duration-[140ms] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isParsingImage ? (
                <Loader2 className="w-4 h-4 text-muted animate-spin" aria-hidden="true" />
              ) : (
                <Image className="w-4 h-4 text-muted" aria-hidden="true" />
              )}
              <span>{isParsingImage ? 'Membaca…' : 'Tangkapan layar'}</span>
            </button>
          </div>

          {(isParsingImage || imageError) && (
            <p
              role={imageError ? 'alert' : 'status'}
              className={`mt-2.5 text-center text-xs font-semibold ${
                imageError ? 'text-clay-deep' : 'text-muted'
              }`}
            >
              {imageError ?? 'Membaca tangkapan layar…'}
            </p>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="space-y-2.5">
        <h3 className="text-[13px] font-semibold text-ink px-1">Catatan terbaru</h3>

        {recentTransactions.length === 0 ? (
          <div className="paper-card rounded-2xl p-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-paper-2 text-muted flex items-center justify-center mx-auto">
              <Calendar className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="text-sm font-semibold text-ink">Belum ada catatan</div>
            <p className="text-[13px] text-muted">
              Mulai dari mikrofon di atas, atau tekan tombol catat.
            </p>
          </div>
        ) : (
          <div className="paper-card rounded-2xl divide-y divide-line overflow-hidden">
            {recentTransactions.map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => onSelectTransaction?.(tx)}
                className="w-full text-left px-4 py-3.5 flex items-center justify-between hover:bg-paper active:bg-paper-2 transition-colors duration-[140ms]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${
                      tx.type === 'INCOME'
                        ? 'bg-sage-soft text-sage-deep'
                        : 'bg-clay-soft text-clay-deep'
                    }`}
                  >
                    {tx.type === 'INCOME' ? (
                      <TrendingUp className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <TrendingDown className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink truncate">
                      {tx.description || tx.category}
                    </div>
                    <div className="text-xs text-muted flex items-center gap-1.5 mt-0.5">
                      <span className="truncate">{tx.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0 tabular-nums">
                        {formatDayMonth(tx.occurred_on)}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className={`text-sm font-bold tabular-nums shrink-0 pl-3 ${
                    tx.type === 'INCOME' ? 'text-sage-deep' : 'text-ink'
                  }`}
                >
                  {tx.type === 'INCOME' ? '+' : '-'}
                  {formatRupiah(tx.amount_idr)}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

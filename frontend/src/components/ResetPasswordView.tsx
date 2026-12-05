import React, { useState } from 'react';
import { Loader2, Lock, Check } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface ResetPasswordViewProps {
  onUpdatePassword: (newPassword: string) => Promise<void>;
  onCancel: () => Promise<void>;
}

export const ResetPasswordView: React.FC<ResetPasswordViewProps> = ({
  onUpdatePassword,
  onCancel,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (newPassword.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi belum sama.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg(null);
      await onUpdatePassword(newPassword);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink font-sans flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm animate-slide-up">
        <div className="flex flex-col items-center text-center mb-7">
          <BrandMark size={48} className="mb-3" />
          <h1 className="text-xl font-bold tracking-tight">Atur ulang kata sandi</h1>
          <p className="text-sm text-muted mt-1">Buat kata sandi baru untuk akunmu.</p>
        </div>

        <form onSubmit={handleSubmit} className="paper-card rounded-2xl p-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="new-password" className="block text-xs font-semibold text-ink-soft">
              Kata sandi baru
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full pl-10 pr-3.5 py-3 bg-paper border border-line rounded-[10px] text-sm text-ink placeholder-muted focus:border-sage transition-colors duration-[140ms]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="confirm-new-password"
              className="block text-xs font-semibold text-ink-soft"
            >
              Ulangi kata sandi baru
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="w-full pl-10 pr-3.5 py-3 bg-paper border border-line rounded-[10px] text-sm text-ink placeholder-muted focus:border-sage transition-colors duration-[140ms]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="text-xs font-medium text-clay-deep bg-clay-soft p-2.5 rounded-[10px]">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[44px] py-3 bg-sage hover:bg-sage-deep active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm rounded-[10px] flex items-center justify-center gap-2 transition-[background-color,transform] duration-[140ms]"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Simpan kata sandi baru</span>
              </>
            )}
          </button>

          <div className="text-center pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void onCancel()}
              className="min-h-[40px] px-3 text-xs text-ink-soft font-semibold hover:text-clay-deep active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-[140ms]"
            >
              Batal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

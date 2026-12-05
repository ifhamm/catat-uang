import React, { useState } from 'react';
import { Loader2, Lock, Mail, ArrowRight } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface LoginViewProps {
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string) => Promise<void>;
  onRequestPasswordReset: (email: string) => Promise<void>;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onSignIn,
  onSignUp,
  onRequestPasswordReset,
}) => {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER' | 'FORGOT'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegister = mode === 'REGISTER';
  const isForgot = mode === 'FORGOT';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    if (isForgot) {
      if (!trimmedEmail) {
        setErrorMsg('Email wajib diisi.');
        return;
      }

      try {
        setIsSubmitting(true);
        setErrorMsg(null);
        setSuccessMsg(null);
        await onRequestPasswordReset(trimmedEmail);
        setSuccessMsg(
          `Tautan atur ulang kata sandi telah dikirim ke ${trimmedEmail}. Cek kotak masuk atau folder spam.`
        );
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan. Coba lagi.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!trimmedEmail || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }
    if (isRegister && password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }
    if (isRegister && password !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi belum sama.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      if (isRegister) {
        await onSignUp(trimmedEmail, password);
      } else {
        await onSignIn(trimmedEmail, password);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan. Coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchMode = (nextMode: 'LOGIN' | 'REGISTER' | 'FORGOT') => {
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="min-h-screen bg-paper text-ink font-sans flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm animate-slide-up">
        <div className="flex flex-col items-center text-center mb-7">
          <BrandMark size={48} className="mb-3" />
          <h1 className="text-xl font-bold tracking-tight">Catat Uang</h1>
          <p className="text-sm text-muted mt-1">
            {isForgot
              ? 'Masukkan email akunmu. Kami akan kirim tautan untuk mengatur ulang kata sandi.'
              : isRegister
                ? 'Buat akun agar catatanmu tersimpan aman.'
                : 'Masuk untuk lanjut mencatat keuanganmu.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="paper-card rounded-2xl p-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-xs font-semibold text-ink-soft">
              Email
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full pl-10 pr-3.5 py-3 bg-paper border border-line rounded-[10px] text-sm text-ink placeholder-muted focus:border-sage transition-colors duration-[140ms]"
              />
            </div>
          </div>

          {!isForgot && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="password" className="block text-xs font-semibold text-ink-soft">
                  Kata sandi
                </label>
                {!isRegister && (
                  <button
                    type="button"
                    onClick={() => switchMode('FORGOT')}
                    className="text-xs font-semibold text-sage-deep hover:text-sage active:scale-[0.98] transition-colors duration-[140ms]"
                  >
                    Lupa kata sandi?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  type="password"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-10 pr-3.5 py-3 bg-paper border border-line rounded-[10px] text-sm text-ink placeholder-muted focus:border-sage transition-colors duration-[140ms]"
                />
              </div>
            </div>
          )}

          {isRegister && (
            <div className="space-y-1.5 animate-fade-in">
              <label htmlFor="confirm" className="block text-xs font-semibold text-ink-soft">
                Ulangi kata sandi
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  className="w-full pl-10 pr-3.5 py-3 bg-paper border border-line rounded-[10px] text-sm text-ink placeholder-muted focus:border-sage transition-colors duration-[140ms]"
                />
              </div>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="bg-sage-soft border border-sage/25 text-sage-deep rounded-[10px] p-3 text-xs font-medium"
            >
              {successMsg}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="text-xs font-medium text-clay-deep bg-clay-soft p-2.5 rounded-[10px]"
            >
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
                <span>
                  {isForgot
                    ? successMsg
                      ? 'Kirim ulang tautan'
                      : 'Kirim tautan atur ulang'
                    : isRegister
                      ? 'Buat akun'
                      : 'Masuk'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() =>
                switchMode(isForgot ? 'LOGIN' : isRegister ? 'LOGIN' : 'REGISTER')
              }
              className="min-h-[40px] px-2 text-xs text-ink-soft font-semibold hover:text-sage-deep active:scale-[0.98] transition-colors duration-[140ms]"
            >
              {isForgot
                ? 'Kembali ke halaman masuk'
                : isRegister
                  ? 'Sudah punya akun? Masuk'
                  : 'Belum punya akun? Daftar dulu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

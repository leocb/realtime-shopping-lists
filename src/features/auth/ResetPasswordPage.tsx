import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { FullPageLoader } from '../../components/FullPageLoader';
import { Button } from '../../components/ui/Button';
import { errorMessageKey, type AppErrorCode } from '../../lib/errors';
import { confirmPasswordReset, verifyResetCode } from './auth-actions';

type Status = 'verifying' | 'ready' | 'done' | 'invalid';

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const code = params.get('oobCode');

  const [status, setStatus] = useState<Status>(code ? 'verifying' : 'invalid');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errorCode, setErrorCode] = useState<AppErrorCode | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!code) return;
    verifyResetCode(code)
      .then(() => setStatus('ready'))
      .catch(() => setStatus('invalid'));
  }, [code]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!code) return;
    setErrorCode(null);

    if (password.length < 8) {
      setErrorCode('weak_password');
      return;
    }
    if (password !== confirmation) {
      setErrorCode('invalid_credential');
      return;
    }

    setBusy(true);
    try {
      await confirmPasswordReset(code, password);
      setStatus('done');
    } catch (error) {
      const codeFromError =
        error instanceof Error ? (error as { code?: AppErrorCode }).code : undefined;
      setErrorCode(codeFromError ?? 'unknown');
    } finally {
      setBusy(false);
    }
  };

  const errorMessage =
    errorCode === 'invalid_credential'
      ? t('auth.passwordMismatch')
      : errorCode
        ? t(errorMessageKey(errorCode))
        : null;

  return (
    <section className="flex flex-1 items-center justify-center py-6">
      <div className="w-full max-w-md rounded-[2rem] border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight">{t('auth.resetTitle')}</h1>

        {status === 'verifying' ? (
          <div className="py-8">
            <FullPageLoader />
          </div>
        ) : null}

        {status === 'invalid' ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-muted">{t('auth.invalidResetLink')}</p>
            <Link
              to="/welcome"
              className="inline-flex min-h-11 items-center rounded-2xl bg-accent px-5 text-sm font-semibold text-white"
            >
              {t('auth.backToSignIn')}
            </Link>
          </div>
        ) : null}

        {status === 'done' ? (
          <div className="mt-4 space-y-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-accent-strong">
              <Check size={18} aria-hidden />
              {t('auth.resetDone')}
            </p>
            <Link
              to="/welcome"
              className="inline-flex min-h-11 items-center rounded-2xl bg-accent px-5 text-sm font-semibold text-white"
            >
              {t('auth.backToSignIn')}
            </Link>
          </div>
        ) : null}

        {status === 'ready' ? (
          <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-4">
            <div>
              <label htmlFor="new-password" className="text-sm font-semibold">
                {t('auth.newPassword')}
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="text-sm font-semibold">
                {t('auth.confirmPassword')}
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
              />
            </div>

            {errorMessage ? (
              <p
                role="alert"
                className="rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato"
              >
                {errorMessage}
              </p>
            ) : null}

            <Button type="submit" loading={busy} className="w-full">
              {t('auth.resetTitle')}
            </Button>
          </form>
        ) : null}
      </div>
    </section>
  );
}

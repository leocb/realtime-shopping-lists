import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { FullPageLoader } from '../../components/FullPageLoader';
import { Button } from '../../components/ui/Button';
import { errorMessageKey, toAppError, type AppErrorCode } from '../../lib/errors';
import { useAuth } from './auth-context';
import {
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  sendPasswordReset,
} from './auth-actions';

type Mode = 'signIn' | 'signUp' | 'reset';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden>
      <path
        fill="#4285F4"
        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 5.48 3.16l2.49-1.05C19.1 3.65 16.1 1.8 12.2 1.8 6.4 1.8 1.8 6.4 1.8 12.2c0 5.6 4.4 10.2 10.4 10.2 5.9 0 9.8-4.2 9.8-9.9 0-.5-.05-1-.1-1.4z"
      />
    </svg>
  );
}

export function WelcomePage() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorCode, setErrorCode] = useState<AppErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  if (loading) return <FullPageLoader />;
  if (user) return <Navigate to="/" replace />;

  const modeTitle =
    mode === 'signIn'
      ? t('auth.signIn')
      : mode === 'signUp'
        ? t('auth.signUp')
        : t('auth.resetTitle');

  const changeMode = (next: Mode) => {
    setMode(next);
    setErrorCode(null);
    setResetSent(false);
    setPassword('');
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorCode(null);

    if (!EMAIL_PATTERN.test(email.trim())) {
      setErrorCode('invalid_email');
      return;
    }
    if (mode === 'signUp' && password.length < 8) {
      setErrorCode('weak_password');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signIn') {
        await signInWithEmail(email, password);
        navigate('/');
      } else if (mode === 'signUp') {
        await signUpWithEmail(email, password);
        navigate('/onboarding');
      } else {
        await sendPasswordReset(email);
        setResetSent(true);
      }
    } catch (error) {
      setErrorCode(toAppError(error).code);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setErrorCode(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      navigate('/');
    } catch (error) {
      setErrorCode(toAppError(error).code);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-1 items-center justify-center py-6">
      <div className="w-full max-w-md rounded-[2rem] border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <img src="/logo.svg" alt="" width={64} height={64} className="rounded-2xl" />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">{t('app.name')}</h1>
          <p className="mt-1 text-sm text-muted">{t('app.tagline')}</p>
        </div>

        <h2 className="mt-8 text-lg font-bold">{modeTitle}</h2>

        {resetSent ? (
          <div className="mt-4 rounded-2xl border border-line bg-accent-soft p-4 text-sm text-ink">
            <MailCheck size={20} className="mb-2 text-accent-strong" aria-hidden />
            <p className="font-semibold">{t('auth.resetSent')}</p>
            <button
              type="button"
              onClick={() => changeMode('signIn')}
              className="mt-3 font-semibold text-accent-strong underline-offset-4 hover:underline"
            >
              {t('auth.backToSignIn')}
            </button>
          </div>
        ) : (
          <>
            {mode !== 'reset' ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  className="mt-4 w-full"
                  onClick={() => void handleGoogle()}
                  disabled={busy}
                >
                  <GoogleIcon />
                  {t('auth.google')}
                </Button>
                <div className="my-6 h-px bg-line" aria-hidden />
              </>
            ) : null}

            <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-4">
              {mode === 'reset' ? (
                <p className="text-sm text-muted">{t('auth.resetInstructions')}</p>
              ) : null}

              <div>
                <label htmlFor="email" className="text-sm font-semibold">
                  {t('auth.email')}
                </label>
                <input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder={t('auth.emailPlaceholder')}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
                />
              </div>

              {mode !== 'reset' ? (
                <div>
                  <label htmlFor="password" className="text-sm font-semibold">
                    {t('auth.password')}
                  </label>
                  <input
                    id="password"
                    type="password"
                    autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                    placeholder={t('auth.passwordPlaceholder')}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
                  />
                  {mode === 'signUp' ? (
                    <p className="mt-1.5 text-xs text-muted">{t('auth.passwordHint')}</p>
                  ) : null}
                </div>
              ) : null}

              {errorCode ? (
                <p
                  role="alert"
                  className="rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato"
                >
                  {t(errorMessageKey(errorCode))}
                </p>
              ) : null}

              <Button type="submit" loading={busy} className="w-full">
                {mode === 'signIn'
                  ? t('auth.signIn')
                  : mode === 'signUp'
                    ? t('auth.signUp')
                    : t('auth.sendReset')}
              </Button>
            </form>

            <div className="mt-6 flex flex-col gap-2 text-center text-sm">
              {mode === 'signIn' ? (
                <button
                  type="button"
                  onClick={() => changeMode('signUp')}
                  className="font-semibold text-accent-strong underline-offset-4 hover:underline"
                >
                  {t('auth.switchToSignUp')}
                </button>
              ) : null}
              {mode === 'signUp' ? (
                <button
                  type="button"
                  onClick={() => changeMode('signIn')}
                  className="font-semibold text-accent-strong underline-offset-4 hover:underline"
                >
                  {t('auth.switchToSignIn')}
                </button>
              ) : null}
              {mode === 'signIn' ? (
                <>
                  <Link
                    to="/email-link"
                    className="font-semibold text-accent-strong underline-offset-4 hover:underline"
                  >
                    {t('emailLink.useLink')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => changeMode('reset')}
                    className="text-muted underline-offset-4 hover:underline"
                  >
                    {t('auth.forgot')}
                  </button>
                </>
              ) : null}
              {mode === 'reset' ? (
                <button
                  type="button"
                  onClick={() => changeMode('signIn')}
                  className="font-semibold text-accent-strong underline-offset-4 hover:underline"
                >
                  {t('auth.backToSignIn')}
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Fingerprint, KeyRound } from 'lucide-react';
import { FullPageLoader } from '../../components/FullPageLoader';
import { Button } from '../../components/ui/Button';
import { errorMessageKey, toAppError, type AppErrorCode } from '../../lib/errors';
import { safeRedirect } from '../../lib/redirect';
import { APP_VERSION } from '../../lib/version';
import { useAuth } from './auth-context';
import { signInWithGoogle } from './auth-actions';
import { passkeysSupported, registerWithPasskey, signInWithPasskey } from './passkey';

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

type Mode = 'signIn' | 'register';

export function WelcomePage() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = safeRedirect(params.get('redirect'));

  const [mode, setMode] = useState<Mode>('signIn');
  const [displayName, setDisplayName] = useState('');
  const [errorCode, setErrorCode] = useState<AppErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const supported = passkeysSupported();

  if (loading) return <FullPageLoader />;
  if (user) return <Navigate to={redirect} replace />;

  const handleGoogle = async () => {
    setErrorCode(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      navigate(redirect);
    } catch (error) {
      setErrorCode(toAppError(error).code);
    } finally {
      setBusy(false);
    }
  };

  const handlePasskey = async () => {
    setErrorCode(null);

    if (mode === 'register' && displayName.trim().length === 0) {
      setErrorCode('name_required');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') {
        await registerWithPasskey(displayName.trim());
        navigate(redirect === '/' ? '/onboarding' : redirect);
      } else {
        await signInWithPasskey();
        navigate(redirect);
      }
    } catch (error) {
      setErrorCode(toAppError(error).code);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-1 items-center justify-center py-6">
      <div className="w-full max-w-md rounded-[1.5rem] border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <img src="/logo.svg?v=3" alt="" width={64} height={64} className="rounded-2xl" />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">{t('app.name')}</h1>
          <p className="mt-1 text-sm text-muted">{t('app.tagline')}</p>
        </div>

        {mode === 'register' ? (
          <div className="mt-8">
            <label htmlFor="passkey-name" className="text-sm font-semibold">
              {t('auth.passkeyName')}
            </label>
            <input
              id="passkey-name"
              type="text"
              autoFocus
              maxLength={60}
              placeholder={t('auth.passkeyNamePlaceholder')}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
            />
            <Button
              type="button"
              loading={busy}
              disabled={!supported}
              className="mt-4 w-full"
              onClick={() => void handlePasskey()}
            >
              <KeyRound size={18} aria-hidden />
              {t('auth.passkeyCreateSubmit')}
            </Button>
            <button
              type="button"
              onClick={() => {
                setMode('signIn');
                setErrorCode(null);
              }}
              className="mt-4 w-full text-sm font-semibold text-accent-strong underline-offset-4 hover:underline"
            >
              {t('auth.passkeySwitchSignIn')}
            </button>
          </div>
        ) : (
          <>
            <Button
              type="button"
              variant="secondary"
              className="mt-8 w-full"
              onClick={() => void handleGoogle()}
              disabled={busy}
            >
              <GoogleIcon />
              {t('auth.google')}
            </Button>

            <div className="my-5 flex items-center gap-3 text-xs font-semibold text-muted">
              <span className="h-px flex-1 bg-line" aria-hidden />
              {t('auth.passkeyOr')}
              <span className="h-px flex-1 bg-line" aria-hidden />
            </div>

            <Button
              type="button"
              className="w-full"
              loading={busy}
              disabled={!supported}
              onClick={() => void handlePasskey()}
            >
              <Fingerprint size={18} aria-hidden />
              {t('auth.passkeySignIn')}
            </Button>

            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorCode(null);
              }}
              className="mt-6 w-full text-sm font-semibold text-accent-strong underline-offset-4 hover:underline"
            >
              {t('auth.passkeySwitchRegister')}
            </button>
          </>
        )}

        {!supported ? (
          <p className="mt-4 rounded-2xl bg-sun/10 px-4 py-3 text-sm font-semibold">
            {t('auth.passkeyUnsupported')}
          </p>
        ) : null}

        {errorCode ? (
          <p
            role="alert"
            className="mt-5 rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato-strong"
          >
            {t(errorMessageKey(errorCode))}
          </p>
        ) : null}

        <p className="mt-6 text-center text-xs text-muted">
          {t('app.version', { version: APP_VERSION })}
        </p>
      </div>
    </section>
  );
}

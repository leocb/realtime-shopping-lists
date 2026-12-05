import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { FullPageLoader } from '../../components/FullPageLoader';
import { Button } from '../../components/ui/Button';
import { errorMessageKey, toAppError, type AppErrorCode } from '../../lib/errors';
import { safeRedirect } from '../../lib/redirect';
import { useAuth } from './auth-context';
import { signInWithGoogle } from './auth-actions';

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
  const [params] = useSearchParams();
  const redirect = safeRedirect(params.get('redirect'));

  const [errorCode, setErrorCode] = useState<AppErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const standalone = window.matchMedia('(display-mode: standalone)').matches;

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

  return (
    <section className="flex flex-1 items-center justify-center py-6">
      <div className="w-full max-w-md rounded-[2rem] border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <img src="/logo.svg" alt="" width={64} height={64} className="rounded-2xl" />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">{t('app.name')}</h1>
          <p className="mt-1 text-sm text-muted">{t('app.tagline')}</p>
        </div>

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

        <div className="my-6 h-px bg-line" aria-hidden />

        <Link
          to={
            redirect === '/'
              ? '/email-link'
              : `/email-link?redirect=${encodeURIComponent(redirect)}`
          }
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 text-sm font-semibold text-on-accent shadow-sm shadow-accent/25 transition-transform duration-150 active:scale-[0.98] hover:bg-accent-strong"
        >
          <Mail size={18} aria-hidden />
          {t('emailLink.useLink')}
        </Link>

        {standalone ? (
          <p className="mt-2 text-xs text-muted">{t('auth.linkStandaloneHint')}</p>
        ) : null}

        {errorCode ? (
          <p
            role="alert"
            className="mt-5 rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato"
          >
            {t(errorMessageKey(errorCode))}
          </p>
        ) : null}
      </div>
    </section>
  );
}

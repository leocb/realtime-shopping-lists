import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { FullPageLoader } from '../../components/FullPageLoader';
import { Button } from '../../components/ui/Button';
import { errorMessageKey, toAppError, type AppErrorCode } from '../../lib/errors';
import { safeRedirect } from '../../lib/redirect';
import {
  completeEmailLinkSignIn,
  isEmailLinkUrl,
  sendEmailLink,
  storedEmailLinkAddress,
} from './email-link';

type Mode = 'send' | 'sent' | 'confirm' | 'completing';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function initialState(): { mode: Mode; email: string } {
  const storedEmail = storedEmailLinkAddress();
  if (isEmailLinkUrl(window.location.href)) {
    return { mode: storedEmail ? 'completing' : 'confirm', email: storedEmail ?? '' };
  }
  return { mode: 'send', email: '' };
}

export function EmailLinkPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = safeRedirect(params.get('redirect'));

  const initial = initialState();
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [email, setEmail] = useState(initial.email);
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<AppErrorCode | null>(null);
  const completionStarted = useRef(false);

  useEffect(() => {
    if (initial.mode !== 'completing' || completionStarted.current) return;
    completionStarted.current = true;
    completeEmailLinkSignIn(initial.email, window.location.href)
      .then(() => navigate(redirect, { replace: true }))
      .catch((error) => {
        setErrorCode(toAppError(error).code);
        setMode('confirm');
      });
  }, [initial.email, initial.mode, navigate, redirect]);

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();
    setErrorCode(null);
    if (!EMAIL_PATTERN.test(email.trim())) {
      setErrorCode('invalid_email');
      return;
    }
    setBusy(true);
    try {
      await sendEmailLink(email, redirect === '/' ? undefined : redirect);
      setMode('sent');
    } catch (error) {
      setErrorCode(toAppError(error).code);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (event: FormEvent) => {
    event.preventDefault();
    setErrorCode(null);
    if (!EMAIL_PATTERN.test(email.trim())) {
      setErrorCode('invalid_email');
      return;
    }
    setBusy(true);
    try {
      await completeEmailLinkSignIn(email, window.location.href);
      navigate(redirect, { replace: true });
    } catch (error) {
      setErrorCode(toAppError(error).code);
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'completing') {
    return (
      <section className="flex flex-1 items-center justify-center py-16">
        <FullPageLoader />
      </section>
    );
  }

  return (
    <section className="flex flex-1 items-center justify-center py-6">
      <div className="w-full max-w-md rounded-[2rem] border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight">{t('emailLink.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('emailLink.instructions')}</p>

        {mode === 'sent' ? (
          <div className="mt-5 rounded-2xl border border-line bg-accent-soft p-4 text-sm text-ink">
            <MailCheck size={20} className="mb-2 text-accent-strong" aria-hidden />
            <p className="font-semibold">{t('emailLink.sent')}</p>
            <button
              type="button"
              onClick={() => {
                setMode('send');
                setEmail('');
              }}
              className="mt-3 font-semibold text-accent-strong underline-offset-4 hover:underline"
            >
              {t('emailLink.again')}
            </button>
          </div>
        ) : (
          <form
            onSubmit={(event) =>
              void (mode === 'confirm' ? handleConfirm(event) : handleSend(event))
            }
            noValidate
            className="mt-5 space-y-4"
          >
            {mode === 'confirm' ? <p className="text-sm">{t('emailLink.confirm')}</p> : null}

            <div>
              <label htmlFor="email-link-email" className="text-sm font-semibold">
                {t('auth.email')}
              </label>
              <input
                id="email-link-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t('auth.emailPlaceholder')}
                className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
              />
            </div>

            {errorCode ? (
              <p
                role="alert"
                className="rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato"
              >
                {t(errorMessageKey(errorCode))}
              </p>
            ) : null}

            <Button type="submit" loading={busy} className="w-full">
              {mode === 'confirm' ? t('emailLink.confirmAction') : t('emailLink.send')}
            </Button>
          </form>
        )}

        <div className="mt-6 flex flex-col gap-2 text-center text-sm">
          <Link
            to={redirect === '/' ? '/welcome' : `/welcome?redirect=${encodeURIComponent(redirect)}`}
            className="font-semibold text-accent-strong underline-offset-4 hover:underline"
          >
            {t('auth.backToSignIn')}
          </Link>
        </div>
      </div>
    </section>
  );
}

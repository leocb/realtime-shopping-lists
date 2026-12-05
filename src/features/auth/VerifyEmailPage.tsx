import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { toAppError, type AppErrorCode } from '../../lib/errors';
import { useAuth } from '../auth/auth-context';
import { reloadCurrentUser, sendVerificationEmail } from '../auth/auth-actions';

export function VerifyEmailPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorCode, setErrorCode] = useState<AppErrorCode | null>(null);

  if (!user) return null;

  const handleResend = async () => {
    setBusy(true);
    setErrorCode(null);
    try {
      await sendVerificationEmail(user);
      setSent(true);
    } catch (error) {
      setErrorCode(toAppError(error).code);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-md py-10">
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-8 text-center shadow-sm">
        <MailCheck size={36} className="mx-auto text-accent" aria-hidden />
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight">{t('auth.verifyTitle')}</h1>
        <p className="mt-3 text-sm text-muted">{t('auth.verifyBody', { email: user.email })}</p>

        {sent ? (
          <p className="mt-4 text-sm font-semibold text-accent-strong">{t('auth.verifySent')}</p>
        ) : null}
        {errorCode ? (
          <p role="alert" className="mt-4 text-sm font-semibold text-tomato">
            {t('errors.generic')}
          </p>
        ) : null}

        <div className="mt-6 flex flex-col gap-3">
          <Button type="button" loading={busy} onClick={() => void handleResend()}>
            {t('auth.verifyResend')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              void reloadCurrentUser();
              navigate('/');
            }}
          >
            {t('auth.verifyCheck')}
          </Button>
          <Link
            to="/"
            className="text-sm font-semibold text-accent-strong underline-offset-4 hover:underline"
          >
            {t('auth.verifyBack')}
          </Link>
        </div>
      </div>
    </section>
  );
}

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Trash2, UserRound } from 'lucide-react';
import { LanguageMenu } from '../../components/LanguageMenu';
import { Button } from '../../components/ui/Button';
import { useTheme, type Theme } from '../../theme/theme-context';
import { useAuth } from '../auth/auth-context';
import { signOutUser } from '../auth/auth-actions';
import { ProfileForm } from '../profile/ProfileForm';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { InstallSection } from './InstallSection';
import { APP_VERSION } from '../../lib/version';
import { IntegrationsSection } from './IntegrationsSection';
import { NotificationsSection } from './NotificationsSection';

const THEME_OPTIONS: Theme[] = ['system', 'light', 'dark'];

export function SettingsPage() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOutUser();
    navigate('/welcome', { replace: true });
  };

  return (
    <section className="flex flex-col gap-6 py-8">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t('settings.title')}</h1>

      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <UserRound size={18} aria-hidden />
          {t('settings.profileTitle')}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {t('settings.signedInAs', { email: user.email ?? t('settings.passkeyAccount') })}
        </p>
        <div className="mt-6">
          <ProfileForm user={user} profile={profile} />
        </div>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-bold">{t('settings.appearanceTitle')}</h2>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t('theme.label')}>
          {THEME_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={theme === option}
              onClick={() => setTheme(option)}
              className={`min-h-11 rounded-2xl border px-4 text-sm font-semibold transition-colors ${
                theme === option
                  ? 'border-accent bg-accent-soft text-accent-strong'
                  : 'border-line bg-surface-2 text-muted hover:text-ink'
              }`}
            >
              {t(`theme.${option}`)}
            </button>
          ))}
        </div>

        <h2 className="mt-8 text-lg font-bold">{t('settings.languageTitle')}</h2>
        <div className="mt-3 flex items-center gap-3">
          <LanguageMenu />
          <Link
            to="/"
            className="text-sm font-semibold text-accent-strong underline-offset-4 hover:underline"
          >
            {t('nav.home')}
          </Link>
        </div>
      </div>

      <InstallSection />

      <NotificationsSection />

      <IntegrationsSection />

      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-bold">{t('settings.accountTitle')}</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="button" variant="secondary" onClick={() => void handleSignOut()}>
            <LogOut size={18} aria-hidden />
            {t('auth.signOut')}
          </Button>
        </div>

        <div className="mt-8 rounded-2xl border border-tomato/30 bg-tomato/5 p-4">
          <h3 className="text-base font-bold text-tomato">{t('settings.deleteTitle')}</h3>
          <p className="mt-1 text-sm text-muted">{t('settings.deleteBody')}</p>
          <Button
            type="button"
            variant="danger"
            className="mt-4"
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 size={18} aria-hidden />
            {t('settings.deleteAction')}
          </Button>
        </div>
      </div>

      {confirmingDelete ? <DeleteAccountDialog onClose={() => setConfirmingDelete(false)} /> : null}

      <p className="text-center text-xs text-muted">{t('app.version', { version: APP_VERSION })}</p>
    </section>
  );
}

import { MailWarning } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-context';
import { AccountMenu } from './AccountMenu';
import { LanguageMenu } from './LanguageMenu';
import { ThemeToggle } from './ThemeToggle';

export function AppShell() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <div className="relative flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-4">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-2xl px-2 py-1 transition-opacity hover:opacity-80"
        >
          <img src="/logo.svg" alt="" width={36} height={36} className="rounded-xl" />
          <span className="text-sm font-bold tracking-tight">{t('app.name')}</span>
        </Link>
        <div className="flex items-center gap-2">
          <LanguageMenu />
          <ThemeToggle />
          <AccountMenu />
        </div>
      </header>

      {user && !user.emailVerified ? (
        <div className="mx-auto mb-2 w-full max-w-3xl px-4">
          <Link
            to="/verify-email"
            className="flex items-center gap-2 rounded-2xl border border-sun/50 bg-sun/10 px-4 py-2 text-sm font-semibold text-ink"
          >
            <MailWarning size={16} aria-hidden />
            {t('auth.verifyTitle')}
          </Link>
        </div>
      ) : null}

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-24">
        <Outlet />
      </main>
    </div>
  );
}

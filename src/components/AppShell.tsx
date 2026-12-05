import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-context';
import { usePresence } from '../features/notifications/presence';
import { subscribeForegroundMessages } from '../features/notifications/push-service';
import { AccountMenu } from './AccountMenu';
import { LanguageMenu } from './LanguageMenu';
import { ThemeToggle } from './ThemeToggle';
import { useToast } from './toast/toast-context';

export function AppShell() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const toast = useToast();

  usePresence(user?.uid);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    let unsubscribe: () => void = () => undefined;

    void subscribeForegroundMessages((payload) => {
      const message = payload.body || payload.title;
      if (message) toast.show(message);
    }).then((cleanup) => {
      if (cancelled) cleanup();
      else unsubscribe = cleanup;
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [user, toast]);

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

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-24">
        <Outlet />
      </main>
    </div>
  );
}

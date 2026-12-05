import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { WifiOff } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { useOnline } from '../lib/use-online';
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
  const online = useOnline();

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
      <header className="pwa-safe-top mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 pb-4">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-2xl px-2 py-1 transition-opacity hover:opacity-80"
        >
          <img src="/logo.svg?v=2" alt="" width={36} height={36} className="rounded-xl" />
          <span className="text-sm font-bold tracking-tight">{t('app.name')}</span>
        </Link>
        <div className="flex items-center gap-2">
          <LanguageMenu />
          <ThemeToggle />
          <AccountMenu />
        </div>
      </header>

      {!online ? (
        <div role="status" className="mx-auto mb-2 w-full max-w-3xl px-4">
          <p className="flex items-center gap-2 rounded-2xl border border-sun/50 bg-sun/10 px-4 py-2 text-sm font-semibold">
            <WifiOff size={16} aria-hidden />
            {t('errors.offline')}
          </p>
        </div>
      ) : null}

      <main className="app-main mx-auto flex w-full max-w-3xl flex-1 flex-col px-4">
        <Outlet />
      </main>
    </div>
  );
}

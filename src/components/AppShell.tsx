import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { WifiOff } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-context';
import { NotificationPrompt } from '../features/notifications/NotificationPrompt';
import { useEnsurePushToken } from '../features/notifications/use-ensure-push-token';
import { usePresence } from '../features/notifications/presence';
import { subscribeForegroundMessages } from '../features/notifications/push-service';
import { placeModelMigrationAction } from '../features/profile/place-model';
import { useLocaleSync } from '../features/profile/use-locale-sync';
import {
  migratePlaceModelRemote,
  PLACE_MODEL_VERSION,
} from '../features/settings/migration-service';
import { useOnline } from '../lib/use-online';
import { AccountMenu } from './AccountMenu';
import { useToast } from './toast/toast-context';

export function AppShell() {
  const { t } = useTranslation();
  const { user, profile, profileLoading } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const migrating = useRef(false);

  usePresence(user?.uid);
  useEnsurePushToken();
  useLocaleSync();

  useEffect(() => {
    if (!user || migrating.current) return;
    const action = placeModelMigrationAction(
      profile,
      profileLoading,
      localStorage.getItem('place-model-version'),
    );
    if (action === 'skip') return;
    if (action === 'mark') {
      localStorage.setItem('place-model-version', String(PLACE_MODEL_VERSION));
      return;
    }
    migrating.current = true;
    void migratePlaceModelRemote()
      .then(() => {
        localStorage.setItem('place-model-version', String(PLACE_MODEL_VERSION));
        window.location.reload();
      })
      .catch(() => undefined);
  }, [user, profile, profileLoading]);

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
      <header className="app-header pwa-safe-top sticky top-0 z-30 w-full">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 pb-3">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-2xl px-2 py-1 transition-opacity hover:opacity-80"
          >
            <img
              src="/logo.svg?v=3"
              alt=""
              width={36}
              height={36}
              className="rounded-xl shadow-sm shadow-black/10"
            />
            <span className="text-sm font-bold tracking-tight">{t('app.name')}</span>
          </Link>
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

      <NotificationPrompt />
    </div>
  );
}

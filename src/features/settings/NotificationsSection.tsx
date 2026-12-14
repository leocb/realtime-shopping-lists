import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, BellOff, Smartphone } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import {
  disablePush,
  enablePush,
  notificationPermission,
  notificationsRequireInstall,
  pushConfigured,
} from '../notifications/push-service';

export function NotificationsSection() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const permission = notificationPermission();
  const enabled = profile?.notificationsEnabled !== false && permission === 'granted';

  const toggle = async () => {
    if (permission === 'denied') {
      toast.show(t('notifications.blocked'));
      return;
    }

    setBusy(true);
    try {
      if (enabled) {
        await disablePush(user.uid);
        toast.show(t('notifications.disabled'));
      } else {
        const result = await enablePush(user.uid);
        if (result === 'ok') toast.show(t('notifications.enabled'));
        else if (result === 'unconfigured') toast.show(t('notifications.unconfigured'));
        else if (result === 'unsupported') toast.show(t('notifications.unsupported'));
        else if (result === 'denied') toast.show(t('notifications.deniedSettings'));
        else toast.show(t('notifications.error'));
      }
    } catch {
      toast.show(t('notifications.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        {enabled ? <Bell size={18} aria-hidden /> : <BellOff size={18} aria-hidden />}
        {t('notifications.title')}
      </h2>
      <p className="mt-1 text-sm text-muted">{t('notifications.body')}</p>

      {notificationsRequireInstall() ? (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-sun/10 px-4 py-3 text-sm">
          <Smartphone size={16} aria-hidden />
          {t('notifications.installedHint')}
        </p>
      ) : null}

      {permission === 'denied' ? (
        <p className="mt-4 rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato-strong">
          {t('notifications.blocked')}
        </p>
      ) : null}

      {!pushConfigured ? (
        <p className="mt-4 text-sm font-semibold text-muted">{t('notifications.unconfigured')}</p>
      ) : null}

      <div className="mt-4 flex justify-end">
        <Button
          type="button"
          variant={enabled ? 'secondary' : 'primary'}
          loading={busy}
          disabled={!pushConfigured}
          onClick={() => void toggle()}
        >
          {enabled ? t('notifications.disable') : t('notifications.enable')}
        </Button>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { hasCompletedProfile } from '../profile/types';
import {
  enablePush,
  notificationPermission,
  notificationsRequireInstall,
  pushConfigured,
} from './push-service';
import { shouldPromptForNotifications } from './prompt';

const PROMPT_KEY = 'shopping-lists.notificationsPrompted';

function wasPrompted(): boolean {
  try {
    return window.localStorage.getItem(PROMPT_KEY) === '1';
  } catch {
    return true;
  }
}

function markPrompted(): void {
  try {
    window.localStorage.setItem(PROMPT_KEY, '1');
  } catch {
    // A blocked storage does not block the permission prompt itself.
  }
}

export function NotificationPrompt() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const toast = useToast();
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!user || !profile || !hasCompletedProfile(profile)) return null;

  const supported = typeof Notification !== 'undefined' && 'Notification' in window;
  const open =
    !dismissed &&
    shouldPromptForNotifications({
      supported,
      configured: pushConfigured,
      permission: supported ? notificationPermission() : 'unsupported',
      prompted: wasPrompted(),
      enabled: profile.notificationsEnabled !== false,
      requiresInstall: notificationsRequireInstall(),
    });

  if (!open) return null;

  const finish = (message: string) => {
    markPrompted();
    setDismissed(true);
    toast.show(message);
  };

  const later = () => {
    if (!busy) finish(t('notifications.laterInSettings'));
  };

  const enable = async () => {
    setBusy(true);
    try {
      const result = await enablePush(user.uid);
      if (result === 'ok') finish(t('notifications.enabled'));
      else if (result === 'denied') finish(t('notifications.deniedSettings'));
      else if (result === 'unconfigured') finish(t('notifications.unconfigured'));
      else if (result === 'unsupported') finish(t('notifications.unsupported'));
      else finish(t('notifications.error'));
    } catch {
      finish(t('notifications.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      title={t('notifications.promptTitle')}
      body={t('notifications.body')}
      confirmLabel={t('notifications.enable')}
      cancelLabel={t('notifications.notNow')}
      loading={busy}
      onConfirm={() => void enable()}
      onClose={later}
    />
  );
}

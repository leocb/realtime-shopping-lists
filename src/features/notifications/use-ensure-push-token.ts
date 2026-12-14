import { useEffect, useRef } from 'react';
import { useAuth } from '../auth/auth-context';
import { enablePush, notificationPermission } from './push-service';

export function useEnsurePushToken(): void {
  const { user, profile } = useAuth();
  const attempted = useRef(false);

  useEffect(() => {
    if (attempted.current || !user || !profile) return;
    attempted.current = true;
    if (profile.notificationsEnabled === false) return;
    if (notificationPermission() !== 'granted') return;
    void enablePush(user.uid);
  }, [user, profile]);
}

import { getMessaging, getToken, isSupported, onMessage, type Messaging } from 'firebase/messaging';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { app } from '../../lib/firebase';
import { db } from '../../lib/db';

export const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
export const pushConfigured = Boolean(vapidKey);

export type PushResult = 'ok' | 'unsupported' | 'denied' | 'unconfigured' | 'error';

export function notificationPermission(): NotificationPermission | 'unsupported' {
  return typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
}

export function notificationsRequireInstall(): boolean {
  const installed =
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && Boolean((navigator as { standalone?: boolean }).standalone));
  return !installed && /iPhone|iPad|iPod/.test(navigator.userAgent);
}

function deviceId(token: string): string {
  let hash = 0;
  for (let index = 0; index < token.length; index += 1) {
    hash = (hash * 31 + token.charCodeAt(index)) >>> 0;
  }
  return `web_${hash.toString(36)}`;
}

async function messaging(): Promise<Messaging | null> {
  if (!pushConfigured) return null;
  if (!(await isSupported())) return null;
  return getMessaging(app);
}

export async function enablePush(uid: string): Promise<PushResult> {
  if (!pushConfigured || !vapidKey) return 'unconfigured';
  if (!('Notification' in window)) return 'unsupported';

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';

  try {
    const instance = await messaging();
    if (!instance) return 'unsupported';
    const token = await getToken(instance, {
      vapidKey,
      serviceWorkerRegistration: await navigator.serviceWorker.ready,
    });
    if (!token) return 'denied';

    await setDoc(
      doc(db, 'users', uid, 'devices', deviceId(token)),
      { fcmToken: token, platform: 'web', updatedAt: serverTimestamp() },
      { merge: true },
    );
    await updateDoc(doc(db, 'users', uid), {
      notificationsEnabled: true,
      updatedAt: serverTimestamp(),
    });
    return 'ok';
  } catch {
    return 'error';
  }
}

export async function disablePush(uid: string): Promise<void> {
  await updateDoc(doc(db, 'users', uid), {
    notificationsEnabled: false,
    updatedAt: serverTimestamp(),
  });

  const devices = await getDocs(collection(db, 'users', uid, 'devices'));
  await Promise.all(devices.docs.map((device) => deleteDoc(device.ref)));
}

export async function subscribeForegroundMessages(
  handler: (payload: { title: string; body: string; url: string }) => void,
): Promise<() => void> {
  const instance = await messaging();
  if (!instance) return () => undefined;

  return onMessage(instance, (message) => {
    handler({
      title: message.notification?.title ?? '',
      body: message.notification?.body ?? '',
      url: (message.data?.url as string) ?? '/',
    });
  });
}

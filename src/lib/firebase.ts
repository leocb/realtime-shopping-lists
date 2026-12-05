import { getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { emulatorHost, firebaseEnv, useEmulators } from './env';

export const app = getApps()[0] ?? initializeApp(firebaseEnv);

export const auth = getAuth(app);

if (useEmulators) {
  connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
}

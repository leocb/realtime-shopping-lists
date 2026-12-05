import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { emulatorHost, useEmulators } from './env';
import { app } from './firebase';

export const storage = getStorage(app);

if (useEmulators) {
  connectStorageEmulator(storage, emulatorHost, 9199);
}

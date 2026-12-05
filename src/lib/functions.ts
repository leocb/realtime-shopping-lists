import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { functionsEmulatorPort, functionsRegion, emulatorHost, useEmulators } from './env';
import { app } from './firebase';

export const functions = getFunctions(app, functionsRegion);

if (useEmulators) {
  connectFunctionsEmulator(functions, emulatorHost, functionsEmulatorPort);
}

type FirebaseEnv = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
};

const env = import.meta.env;

export const isProductionBuild = env.PROD;

if (isProductionBuild && !env.VITE_FIREBASE_PROJECT_ID) {
  throw new Error('Missing VITE_FIREBASE_PROJECT_ID in the production environment');
}

export const firebaseEnv: FirebaseEnv = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? 'demo-key',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? 'localhost',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? 'demo-listas',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? 'demo-listas.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '000000000000',
  appId: env.VITE_FIREBASE_APP_ID ?? '1:000000000000:web:demo',
};

export const useEmulators = env.VITE_USE_EMULATORS === '1' || env.MODE === 'test' || env.DEV;
export const emulatorHost = env.VITE_EMULATOR_HOST ?? '127.0.0.1';
export const functionsRegion = env.VITE_FUNCTIONS_REGION ?? 'southamerica-east1';
export const functionsEmulatorPort = 5001;

import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/db';

type IntegrationKeys = {
  barcodeReportKey?: string;
  goUpcKey?: string;
};

export async function saveIntegrationKeys(uid: string, keys: IntegrationKeys): Promise<void> {
  const barcodeReportKey = keys.barcodeReportKey?.trim();
  const goUpcKey = keys.goUpcKey?.trim();

  await updateDoc(doc(db, 'users', uid), {
    ...(barcodeReportKey ? { hasBarcodeReportKey: true } : {}),
    ...(goUpcKey ? { hasGoUpcKey: true } : {}),
    updatedAt: serverTimestamp(),
  });

  const secrets = {
    ...(barcodeReportKey ? { barcodeReportKey } : {}),
    ...(goUpcKey ? { goUpcKey } : {}),
  };
  if (Object.keys(secrets).length === 0) return;

  await setDoc(
    doc(db, 'userSecrets', uid),
    { ...secrets, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function saveNfcePricing(uid: string, enabled: boolean): Promise<void> {
  await updateDoc(doc(db, 'users', uid), {
    nfcePricingEnabled: enabled,
    updatedAt: serverTimestamp(),
  });
}

export async function removeBarcodeReportKey(uid: string): Promise<void> {
  await Promise.all([
    setDoc(
      doc(db, 'userSecrets', uid),
      { barcodeReportKey: null, updatedAt: serverTimestamp() },
      { merge: true },
    ),
    updateDoc(doc(db, 'users', uid), {
      hasBarcodeReportKey: false,
      updatedAt: serverTimestamp(),
    }),
  ]);
}

export async function removeGoUpcKey(uid: string): Promise<void> {
  await Promise.all([
    setDoc(
      doc(db, 'userSecrets', uid),
      { goUpcKey: null, updatedAt: serverTimestamp() },
      { merge: true },
    ),
    updateDoc(doc(db, 'users', uid), {
      hasGoUpcKey: false,
      updatedAt: serverTimestamp(),
    }),
  ]);
}

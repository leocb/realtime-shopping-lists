import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/db';

export type BarcodeProvider = 'openfoodfacts' | 'barcodereport';

export async function saveBarcodeSettings(
  uid: string,
  provider: BarcodeProvider,
  apiKey?: string,
): Promise<void> {
  const trimmed = apiKey?.trim();

  await updateDoc(doc(db, 'users', uid), {
    barcodeProvider: provider,
    ...(trimmed ? { hasBarcodeReportKey: true } : {}),
    updatedAt: serverTimestamp(),
  });

  if (trimmed) {
    await setDoc(
      doc(db, 'userSecrets', uid),
      { barcodeReportKey: trimmed, updatedAt: serverTimestamp() },
      { merge: true },
    );
  }
}

export async function removeBarcodeKey(uid: string): Promise<void> {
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

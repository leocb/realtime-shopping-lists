import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth } from '../../lib/firebase';
import { db } from '../../lib/db';

type Preference = {
  locale?: 'en-US' | 'pt-BR';
  theme?: 'system' | 'light' | 'dark';
};

export async function persistPreference(values: Preference): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  try {
    await setDoc(
      doc(db, 'users', uid),
      { ...values, updatedAt: serverTimestamp() },
      { merge: true },
    );
  } catch {
    // Preferences also live in localStorage, so a failed mirror is not user facing.
  }
}

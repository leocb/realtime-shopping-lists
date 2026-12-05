import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/db';
import { mapProfile } from './map-profile';
import type { UserProfile } from './types';

export function subscribeToProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: () => void,
): () => void {
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => onData(snapshot.exists() ? mapProfile(snapshot.data()) : null),
    () => onError(),
  );
}

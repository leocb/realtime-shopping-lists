import { useEffect } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../lib/db';

export function usePresence(uid: string | undefined): void {
  useEffect(() => {
    if (!uid) return;
    const reference = doc(db, 'presence', uid);

    const write = (state: 'active' | 'away') => {
      void setDoc(reference, { state, updatedAt: serverTimestamp() }, { merge: true }).catch(
        () => undefined,
      );
    };

    write(document.visibilityState === 'visible' ? 'active' : 'away');

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') write('active');
    }, 30_000);

    const onVisibility = () => {
      write(document.visibilityState === 'visible' ? 'active' : 'away');
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      write('away');
    };
  }, [uid]);
}

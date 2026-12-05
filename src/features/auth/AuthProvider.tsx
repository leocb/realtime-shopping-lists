import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import type { UserProfile } from '../profile/types';
import { AuthContext } from './auth-context';

type LoadedProfile = { uid: string; profile: UserProfile | null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState<LoadedProfile | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!user) return;

    const uid = user.uid;
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    void import('../profile/profile-subscription')
      .then(({ subscribeToProfile }) => {
        if (cancelled) return;
        unsubscribe = subscribeToProfile(
          uid,
          (profile) => setLoaded({ uid, profile }),
          () => setLoaded({ uid, profile: null }),
        );
      })
      .catch(() => {
        if (!cancelled) setLoaded({ uid, profile: null });
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [user]);

  const profile = user && loaded?.uid === user.uid ? loaded.profile : null;
  const profileLoading = Boolean(user) && loaded?.uid !== user?.uid;

  const value = useMemo(
    () => ({ user, profile, loading, profileLoading }),
    [user, profile, loading, profileLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

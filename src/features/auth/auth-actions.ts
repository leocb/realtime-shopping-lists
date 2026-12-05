import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { toAppError } from '../../lib/errors';
import { auth } from '../../lib/firebase';

export async function signInWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, new GoogleAuthProvider());
    return result.user;
  } catch (error) {
    throw toAppError(error);
  }
}

export async function updateUserIdentity(
  displayName: string,
  photoUrl: string | null,
): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await updateProfile(auth.currentUser, {
      displayName,
      ...(photoUrl ? { photoURL: photoUrl } : {}),
    });
  } catch (error) {
    throw toAppError(error);
  }
}

export async function signOutUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch (error) {
    throw toAppError(error);
  }
}

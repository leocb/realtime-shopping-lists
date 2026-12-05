import {
  confirmPasswordReset as confirmReset,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  verifyPasswordResetCode as verifyPasswordResetCodeRequest,
  type User,
} from 'firebase/auth';
import i18n from '../../i18n';
import { toAppError } from '../../lib/errors';
import { auth } from '../../lib/firebase';

function actionSettings(): { url: string; handleCodeInApp: boolean } {
  return { url: `${window.location.origin}/welcome`, handleCodeInApp: false };
}

export async function signInWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, new GoogleAuthProvider());
    return result.user;
  } catch (error) {
    throw toAppError(error);
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  try {
    const result = await signInWithEmailAndPassword(auth, email.trim(), password);
    return result.user;
  } catch (error) {
    throw toAppError(error);
  }
}

export async function signUpWithEmail(email: string, password: string): Promise<User> {
  try {
    const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await sendVerificationEmail(result.user).catch(() => undefined);
    return result.user;
  } catch (error) {
    throw toAppError(error);
  }
}

export async function sendVerificationEmail(user: User): Promise<void> {
  auth.languageCode = i18n.language;
  await sendEmailVerification(user, actionSettings());
}

export async function sendPasswordReset(email: string): Promise<void> {
  try {
    auth.languageCode = i18n.language;
    await sendPasswordResetEmail(auth, email.trim(), {
      url: `${window.location.origin}/reset`,
      handleCodeInApp: false,
    });
  } catch (error) {
    throw toAppError(error);
  }
}

export async function verifyResetCode(code: string): Promise<string> {
  try {
    return await verifyPasswordResetCodeRequest(auth, code);
  } catch (error) {
    throw toAppError(error);
  }
}

export async function confirmPasswordReset(code: string, password: string): Promise<void> {
  try {
    await confirmReset(auth, code, password);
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

export async function reloadCurrentUser(): Promise<void> {
  try {
    await auth.currentUser?.reload();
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

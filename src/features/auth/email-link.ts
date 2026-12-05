import {
  isSignInWithEmailLink as isSignInWithEmailLinkUrl,
  sendSignInLinkToEmail,
  signInWithEmailLink,
} from 'firebase/auth';
import i18n from '../../i18n';
import { toAppError } from '../../lib/errors';
import { auth } from '../../lib/firebase';

export const EMAIL_LINK_STORAGE_KEY = 'shopping-lists.emailLinkEmail';

function actionSettings(): { url: string; handleCodeInApp: boolean } {
  return {
    url: `${window.location.origin}/email-link`,
    handleCodeInApp: true,
  };
}

export function isEmailLinkUrl(href: string): boolean {
  return isSignInWithEmailLinkUrl(auth, href);
}

export function storedEmailLinkAddress(): string | null {
  return window.localStorage.getItem(EMAIL_LINK_STORAGE_KEY);
}

export async function sendEmailLink(email: string): Promise<void> {
  const trimmed = email.trim();
  try {
    auth.languageCode = i18n.language;
    await sendSignInLinkToEmail(auth, trimmed, actionSettings());
    window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, trimmed);
  } catch (error) {
    throw toAppError(error);
  }
}

export async function completeEmailLinkSignIn(email: string, href: string): Promise<void> {
  try {
    await signInWithEmailLink(auth, email.trim(), href);
    window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
  } catch (error) {
    throw toAppError(error);
  }
}

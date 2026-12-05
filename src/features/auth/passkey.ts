import { signInWithCustomToken, type User } from 'firebase/auth';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import { httpsCallable } from 'firebase/functions';
import { AppError, toAppError } from '../../lib/errors';
import { auth } from '../../lib/firebase';
import { functions } from '../../lib/functions';

type OptionsResponse = {
  challengeId: string;
  options: unknown;
};

type VerifyResponse = {
  customToken: string;
  uid: string;
};

async function passkeyCall<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const response = await httpsCallable<Record<string, unknown>, T>(
    functions,
    'passkeyAuth',
  )({
    action,
    ...payload,
  });
  return response.data;
}

export function passkeysSupported(): boolean {
  return browserSupportsWebAuthn();
}

function mapPasskeyError(
  error: unknown,
  fallback: 'passkey_failed' | 'passkey_register_failed',
): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof DOMException && error.name === 'NotAllowedError') {
    return new AppError('passkey_cancelled');
  }
  const mapped = toAppError(error);
  return mapped.code === 'unknown' ? new AppError(fallback) : mapped;
}

async function completeSignIn(customToken: string): Promise<User> {
  const credential = await signInWithCustomToken(auth, customToken);
  await credential.user.getIdToken(true);
  return credential.user;
}

export async function registerWithPasskey(displayName: string): Promise<User> {
  if (!passkeysSupported()) throw new AppError('passkey_unsupported');

  try {
    const optionsResponse = await passkeyCall<OptionsResponse>('register-options', {
      displayName,
    });
    const attestation = await startRegistration({
      optionsJSON: optionsResponse.options as never,
    });
    const verification = await passkeyCall<VerifyResponse>('register-verify', {
      challengeId: optionsResponse.challengeId,
      response: attestation,
    });
    return completeSignIn(verification.customToken);
  } catch (error) {
    throw mapPasskeyError(error, 'passkey_register_failed');
  }
}

export async function signInWithPasskey(): Promise<User> {
  if (!passkeysSupported()) throw new AppError('passkey_unsupported');

  try {
    const optionsResponse = await passkeyCall<OptionsResponse>('login-options');
    const assertion = await startAuthentication({
      optionsJSON: optionsResponse.options as never,
    });
    const verification = await passkeyCall<VerifyResponse>('login-verify', {
      challengeId: optionsResponse.challengeId,
      response: assertion,
    });
    return completeSignIn(verification.customToken);
  } catch (error) {
    throw mapPasskeyError(error, 'passkey_failed');
  }
}

import crypto from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';

const REGION = 'southamerica-east1';
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const PRODUCTION_ORIGIN = 'https://listas.leobottaro.com';

function allowedOrigins(): string[] {
  const configured = (process.env.WEBAUTHN_ORIGIN || PRODUCTION_ORIGIN)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  for (const local of ['http://localhost:5173', 'http://127.0.0.1:5173']) {
    if (!configured.includes(local)) configured.push(local);
  }
  return configured;
}

function rpIdFor(origin: string): string {
  const configured = (process.env.WEBAUTHN_RP_ID || 'leobottaro.com,localhost,127.0.0.1')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  const hostname = new URL(origin).hostname;
  return configured.includes(hostname) ? hostname : configured[0];
}

function requestContext(request: {
  rawRequest: { headers: Record<string, string | string[] | undefined> };
}): { origin: string; rpID: string } {
  const header = request.rawRequest.headers.origin;
  const origin = typeof header === 'string' && header ? header : PRODUCTION_ORIGIN;
  if (!allowedOrigins().includes(origin)) {
    throw new HttpsError('permission-denied', 'Origin is not allowed');
  }

  return { origin, rpID: rpIdFor(origin) };
}

export const passkeyAuth = onCall({ region: REGION }, async (request) => {
  const db = getFirestore();
  const auth = getAuth();
  const action = (request.data as { action?: unknown }).action;
  const { origin, rpID } = requestContext(
    request as unknown as {
      rawRequest: { headers: Record<string, string | string[] | undefined> };
    },
  );

  if (action === 'register-options') {
    const displayName =
      typeof (request.data as { displayName?: unknown }).displayName === 'string'
        ? (request.data as { displayName: string }).displayName.trim().slice(0, 80) || 'Shopper'
        : 'Shopper';
    const uid = `passkey_${crypto.randomUUID()}`;

    const options = await generateRegistrationOptions({
      rpName: 'Shopping Lists',
      rpID,
      userID: new TextEncoder().encode(uid),
      userName: displayName,
      userDisplayName: displayName,
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'required',
        userVerification: 'required',
      },
    });

    const challengeId = crypto.randomUUID();
    const expiresAt = Date.now() + CHALLENGE_TTL_MS;
    await db
      .collection('webauthn_challenges')
      .doc(challengeId)
      .set({
        challenge: options.challenge,
        uid,
        displayName,
        kind: 'register',
        expiresAt,
        expireAt: Timestamp.fromMillis(expiresAt),
      });

    return { challengeId, options };
  }

  if (action === 'register-verify') {
    const data = request.data as { challengeId?: unknown; response?: unknown };
    if (typeof data.challengeId !== 'string' || !data.response) {
      throw new HttpsError('invalid-argument', 'Missing challenge or response');
    }

    const challengeRef = db.collection('webauthn_challenges').doc(data.challengeId);
    const challenge = await challengeRef.get();
    if (!challenge.exists) throw new HttpsError('not-found', 'Challenge not found');
    const challengeData = challenge.data() as {
      challenge: string;
      uid: string;
      displayName?: string;
      kind: string;
      expiresAt: number;
    };
    await challengeRef.delete();

    if (challengeData.kind !== 'register' || Date.now() > challengeData.expiresAt) {
      throw new HttpsError('failed-precondition', 'Challenge expired');
    }

    const verification = await verifyRegistrationResponse({
      response: data.response as never,
      expectedChallenge: challengeData.challenge,
      expectedOrigin: allowedOrigins(),
      expectedRPID: rpID,
      requireUserVerification: true,
    });

    if (!verification.verified || !verification.registrationInfo) {
      throw new HttpsError('permission-denied', 'Passkey verification failed');
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    const uid = challengeData.uid;
    const customToken = await auth.createCustomToken(uid, { passkey: true });

    await auth.createUser({ uid, displayName: challengeData.displayName || 'Shopper' });
    await auth.setCustomUserClaims(uid, { passkey: true });

    await db
      .collection('webauthn_credentials')
      .doc(credential.id)
      .set({
        credentialId: credential.id,
        uid,
        publicKey: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter,
        transports: credential.transports ?? [],
        credentialDeviceType,
        credentialBackedUp,
        createdAt: Date.now(),
      });

    return { customToken, uid };
  }

  if (action === 'login-options') {
    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'required',
    });

    const challengeId = crypto.randomUUID();
    const expiresAt = Date.now() + CHALLENGE_TTL_MS;
    await db
      .collection('webauthn_challenges')
      .doc(challengeId)
      .set({
        challenge: options.challenge,
        kind: 'login',
        expiresAt,
        expireAt: Timestamp.fromMillis(expiresAt),
      });

    return { challengeId, options };
  }

  if (action === 'login-verify') {
    const data = request.data as { challengeId?: unknown; response?: unknown };
    if (typeof data.challengeId !== 'string' || !data.response) {
      throw new HttpsError('invalid-argument', 'Missing challenge or response');
    }
    const response = data.response as { id?: string };
    if (!response.id) throw new HttpsError('invalid-argument', 'Missing credential id');

    const challengeRef = db.collection('webauthn_challenges').doc(data.challengeId);
    const challenge = await challengeRef.get();
    if (!challenge.exists) throw new HttpsError('not-found', 'Challenge not found');
    const challengeData = challenge.data() as {
      challenge: string;
      kind: string;
      expiresAt: number;
    };
    await challengeRef.delete();

    if (challengeData.kind !== 'login' || Date.now() > challengeData.expiresAt) {
      throw new HttpsError('failed-precondition', 'Challenge expired');
    }

    const credentialRef = db.collection('webauthn_credentials').doc(response.id);
    const credential = await credentialRef.get();
    if (!credential.exists) {
      throw new HttpsError('permission-denied', 'Unknown passkey credential');
    }

    const credentialData = credential.data() as {
      credentialId: string;
      uid: string;
      publicKey: string;
      counter: number;
      transports: string[];
    };

    const verification = await verifyAuthenticationResponse({
      response: data.response as never,
      expectedChallenge: challengeData.challenge,
      expectedOrigin: allowedOrigins(),
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: {
        id: credentialData.credentialId,
        publicKey: new Uint8Array(Buffer.from(credentialData.publicKey, 'base64url')),
        counter: credentialData.counter ?? 0,
        transports: credentialData.transports as never,
      },
    });

    if (!verification.verified) {
      throw new HttpsError('permission-denied', 'Passkey assertion verification failed');
    }

    await credentialRef.update({
      counter: verification.authenticationInfo.newCounter,
      lastUsedAt: Date.now(),
    });

    await auth.setCustomUserClaims(credentialData.uid, { passkey: true });
    const customToken = await auth.createCustomToken(credentialData.uid, { passkey: true });
    return { customToken, uid: credentialData.uid };
  }

  throw new HttpsError('invalid-argument', 'Unknown passkey action');
});

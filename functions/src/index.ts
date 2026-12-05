import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  getFirestore,
  Timestamp,
  type DocumentData,
  type Firestore,
  type Query,
} from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { logger } from 'firebase-functions';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';

if (getApps().length === 0) initializeApp();

const REGION = 'southamerica-east1';
const CALL_OPTIONS = {
  region: REGION,
  cors: ['http://localhost:5173', 'https://listas.leobottaro.com'],
};
const db: Firestore = getFirestore();
const bucket = getStorage().bucket();

async function deleteQuery(query: Query): Promise<void> {
  const snapshot = await query.get();
  await Promise.all(snapshot.docs.map((document) => document.ref.delete()));
}

async function copyListFor(
  sourceId: string,
  source: DocumentData,
  ownerUid: string,
): Promise<string> {
  const now = Timestamp.now();
  const target = db.collection('lists').doc();
  const { id: _ignoredId, ...sourceData } = source as DocumentData & { id?: string };
  void _ignoredId;

  await target.set({
    ...sourceData,
    ownerId: ownerUid,
    copiedFromListId: sourceId,
    memberUids: [ownerUid],
    createdAt: now,
    updatedAt: now,
    lastActivityAt: now,
  });

  await db.collection('memberships').doc(`${ownerUid}_${target.id}`).set({
    uid: ownerUid,
    listId: target.id,
    role: 'owner',
    displayName: '',
    photoUrl: null,
    joinedAt: now,
    lastUsedAt: now,
    archivedAt: null,
    muted: false,
  });

  for (const collectionName of ['items', 'listProducts', 'reports']) {
    const docs = await db.collection(collectionName).where('listId', '==', sourceId).get();
    await Promise.all(
      docs.docs.map((document) => {
        const { id: _id, ...data } = document.data() as DocumentData & { id?: string };
        void _id;
        return db
          .collection(collectionName)
          .doc()
          .set({ ...data, listId: target.id });
      }),
    );
  }

  return target.id;
}

async function deleteListCascade(listId: string): Promise<void> {
  for (const collectionName of ['items', 'listProducts', 'reports', 'memberships']) {
    await deleteQuery(db.collection(collectionName).where('listId', '==', listId));
  }
  await db
    .collection('invites')
    .where('listId', '==', listId)
    .get()
    .then(async (snapshot) => {
      await Promise.all(snapshot.docs.map((document) => document.ref.delete()));
    });
  await db.collection('lists').doc(listId).delete();
}

async function clearAttribution(uid: string): Promise<void> {
  const fieldPairs = [
    ['createdBy', 'createdByName'],
    ['boughtBy', 'boughtByName'],
  ] as const;

  for (const [uidField, nameField] of fieldPairs) {
    const snapshot = await db.collection('items').where(uidField, '==', uid).get();
    await Promise.all(
      snapshot.docs.map((document) => document.ref.update({ [uidField]: null, [nameField]: null })),
    );
  }

  const reports = await db.collection('reports').where('createdBy', '==', uid).get();
  await Promise.all(
    reports.docs.map((document) => document.ref.update({ createdBy: null, createdByName: null })),
  );
}

async function handleOwnedPlaces(uid: string): Promise<void> {
  const places = await db.collection('places').where('ownerId', '==', uid).get();
  for (const place of places.docs) {
    const referencing = await db.collection('lists').where('placeId', '==', place.id).get();
    const heir = referencing.docs.find((document) => document.data().ownerId !== uid);
    if (heir) {
      await place.ref.update({ ownerId: heir.data().ownerId, updatedAt: Timestamp.now() });
    } else {
      await place.ref.delete();
    }
  }
}

async function purgeStoragePrefix(prefix: string): Promise<void> {
  try {
    await bucket.deleteFiles({ prefix, force: true });
  } catch (error) {
    logger.warn('Storage cleanup skipped', { prefix, error });
  }
}

export async function deleteAccountData(uid: string): Promise<void> {
  const ownedLists = await db.collection('lists').where('ownerId', '==', uid).get();
  const memberships = await db.collection('memberships').where('uid', '==', uid).get();
  const listIds = new Set<string>(ownedLists.docs.map((document) => document.id));
  for (const membership of memberships.docs) {
    listIds.add(membership.data().listId as string);
  }

  for (const list of ownedLists.docs) {
    const members = await db.collection('memberships').where('listId', '==', list.id).get();
    for (const member of members.docs) {
      const memberUid = member.data().uid as string;
      if (memberUid === uid) continue;
      await copyListFor(list.id, list.data(), memberUid);
    }
    await deleteListCascade(list.id);
  }

  for (const membership of memberships.docs) {
    const listId = membership.data().listId as string;
    const list = await db.collection('lists').doc(listId).get();
    if (list.exists) {
      const memberUids = (list.data()?.memberUids as string[] | undefined) ?? [];
      await list.ref.update({ memberUids: memberUids.filter((memberUid) => memberUid !== uid) });
    }
    await membership.ref.delete();
  }

  await clearAttribution(uid);
  await handleOwnedPlaces(uid);

  const invites = await db.collection('invites').where('ownerId', '==', uid).get();
  await Promise.all(invites.docs.map((document) => document.ref.delete()));

  const digests = await db.collection('digests').where('uid', '==', uid).get();
  await Promise.all(digests.docs.map((document) => document.ref.delete()));

  const devices = await db.collection('users').doc(uid).collection('devices').get();
  await Promise.all(devices.docs.map((document) => document.ref.delete()));

  await Promise.all([
    db.collection('users').doc(uid).delete(),
    db.collection('userSecrets').doc(uid).delete(),
    db.collection('presence').doc(uid).delete(),
  ]);

  await purgeStoragePrefix(`avatars/${uid}/`);
  for (const listId of listIds) {
    await purgeStoragePrefix(`receipts/${listId}/${uid}/`);
  }

  await getAuth().deleteUser(uid);
}

export const health = onRequest({ region: REGION }, (_request, response) => {
  response.status(200).json({ ok: true, service: 'shopping-lists' });
});

export const createList = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const data = request.data as { name?: unknown; placeId?: unknown; currency?: unknown };
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const placeId = typeof data.placeId === 'string' ? data.placeId : '';
  const currency =
    typeof data.currency === 'string' && /^[A-Z]{3}$/.test(data.currency) ? data.currency : 'USD';

  if (name.length === 0 || name.length > 80) {
    throw new HttpsError('invalid-argument', 'List name must be 1 to 80 characters');
  }
  if (!placeId) throw new HttpsError('invalid-argument', 'A place is required');

  const place = await db.collection('places').doc(placeId).get();
  if (!place.exists) throw new HttpsError('invalid-argument', 'Place not found');
  if (place.data()?.ownerId !== uid) {
    throw new HttpsError('permission-denied', 'Only the place owner can create lists with it');
  }

  const now = Timestamp.now();
  const listRef = db.collection('lists').doc();
  await Promise.all([
    listRef.set({
      ownerId: uid,
      name,
      placeId,
      currency,
      memberUids: [uid],
      lastActivityAt: now,
      createdAt: now,
      updatedAt: now,
    }),
    db.collection('memberships').doc(`${uid}_${listRef.id}`).set({
      uid,
      listId: listRef.id,
      role: 'owner',
      displayName: '',
      photoUrl: null,
      joinedAt: now,
      lastUsedAt: now,
      archivedAt: null,
      muted: false,
    }),
  ]);

  return { listId: listRef.id };
});

export const duplicateList = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const listId =
    typeof (request.data as { listId?: unknown }).listId === 'string'
      ? (request.data as { listId: string }).listId
      : '';
  if (!listId) throw new HttpsError('invalid-argument', 'Missing list');

  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) throw new HttpsError('permission-denied', 'Not a list member');

  const source = await db.collection('lists').doc(listId).get();
  if (!source.exists) throw new HttpsError('not-found', 'List not found');

  const now = Timestamp.now();
  const target = db.collection('lists').doc();
  const data = source.data() ?? {};
  await target.set({
    ...data,
    ownerId: uid,
    copiedFromListId: listId,
    memberUids: [uid],
    createdAt: now,
    updatedAt: now,
    lastActivityAt: now,
  });

  await db
    .collection('memberships')
    .doc(`${uid}_${target.id}`)
    .set({
      uid,
      listId: target.id,
      role: 'owner',
      displayName: membership.data()?.displayName ?? '',
      photoUrl: membership.data()?.photoUrl ?? null,
      joinedAt: now,
      lastUsedAt: now,
      archivedAt: null,
      muted: false,
    });

  const activeItems = await db
    .collection('items')
    .where('listId', '==', listId)
    .where('status', '==', 'active')
    .get();
  await Promise.all(
    activeItems.docs.map((document) =>
      db
        .collection('items')
        .doc()
        .set({ ...document.data(), listId: target.id }),
    ),
  );

  const products = await db.collection('listProducts').where('listId', '==', listId).get();
  await Promise.all(
    products.docs.map((document) =>
      db
        .collection('listProducts')
        .doc()
        .set({ ...document.data(), listId: target.id }),
    ),
  );

  return { listId: target.id };
});

export const clearList = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const listId =
    typeof (request.data as { listId?: unknown }).listId === 'string'
      ? (request.data as { listId: string }).listId
      : '';
  if (!listId) throw new HttpsError('invalid-argument', 'Missing list');

  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) throw new HttpsError('permission-denied', 'Not a list member');
  if (membership.data()?.role !== 'owner') {
    throw new HttpsError('permission-denied', 'Only the owner can clear a list');
  }

  const activeItems = await db
    .collection('items')
    .where('listId', '==', listId)
    .where('status', '==', 'active')
    .get();
  await Promise.all(activeItems.docs.map((document) => document.ref.delete()));

  const now = Timestamp.now();
  await db.collection('lists').doc(listId).update({ lastActivityAt: now, updatedAt: now });

  return { cleared: activeItems.size };
});

export const deleteList = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const listId =
    typeof (request.data as { listId?: unknown }).listId === 'string'
      ? (request.data as { listId: string }).listId
      : '';
  if (!listId) throw new HttpsError('invalid-argument', 'Missing list');

  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) throw new HttpsError('permission-denied', 'Not a list member');
  if (membership.data()?.role !== 'owner') {
    throw new HttpsError('permission-denied', 'Only the owner can delete a list');
  }

  const list = await db.collection('lists').doc(listId).get();
  if (!list.exists) throw new HttpsError('not-found', 'List not found');
  const placeId = list.data()?.placeId as string | undefined;

  await deleteListCascade(listId);

  if (!placeId) return { deleted: true };

  const remaining = await db.collection('lists').where('placeId', '==', placeId).limit(1).get();
  if (!remaining.empty) return { deleted: true };

  const place = await db.collection('places').doc(placeId).get();
  if (!place.exists) return { deleted: true };

  return {
    deleted: true,
    unusedPlace: {
      id: placeId,
      name: place.data()?.name ?? '',
      ownerId: place.data()?.ownerId ?? '',
    },
  };
});

export const deletePlace = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const placeId =
    typeof (request.data as { placeId?: unknown }).placeId === 'string'
      ? (request.data as { placeId: string }).placeId
      : '';
  if (!placeId) throw new HttpsError('invalid-argument', 'Missing place');

  const place = await db.collection('places').doc(placeId).get();
  if (!place.exists) throw new HttpsError('not-found', 'Place not found');
  if (place.data()?.ownerId !== uid) {
    throw new HttpsError('permission-denied', 'Only the place owner can delete it');
  }

  const referencing = await db.collection('lists').where('placeId', '==', placeId).limit(1).get();
  if (!referencing.empty) {
    throw new HttpsError('failed-precondition', 'A list still uses this place');
  }

  await place.ref.delete();
  return { deleted: true };
});

export const deleteAccount = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  try {
    await deleteAccountData(uid);
    return { deleted: true };
  } catch (error) {
    logger.error('Account deletion failed', { uid, error });
    throw new HttpsError('internal', 'Account deletion failed');
  }
});

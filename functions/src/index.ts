import { randomBytes } from 'node:crypto';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  FieldValue,
  getFirestore,
  Timestamp,
  type DocumentData,
  type Firestore,
  type Query,
} from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { getStorage } from 'firebase-admin/storage';
import { logger } from 'firebase-functions';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { digestMessage } from './digest-copy';
import { lookupProduct } from './product-lookup';

if (getApps().length === 0) initializeApp();

export { passkeyAuth } from './passkey';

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

async function profileSnapshot(
  uid: string,
): Promise<{ displayName: string; photoUrl: string | null }> {
  const snapshot = await db.collection('users').doc(uid).get();
  return {
    displayName: (snapshot.data()?.displayName as string | undefined) ?? '',
    photoUrl: (snapshot.data()?.photoUrl as string | null | undefined) ?? null,
  };
}

async function copyListFor(
  sourceId: string,
  source: DocumentData,
  ownerUid: string,
  options: { activeItemsOnly: boolean; includeReports: boolean; includeArchivedPlaces: boolean },
): Promise<string> {
  const now = Timestamp.now();
  const target = db.collection('lists').doc();
  const profile = await profileSnapshot(ownerUid);
  const {
    id: _ignoredId,
    ownerId: _oldOwner,
    placeId: _oldPlace,
    ...sourceData
  } = source as DocumentData & { id?: string; ownerId?: string; placeId?: string };
  void _ignoredId;
  void _oldOwner;
  void _oldPlace;

  await target.set({
    ...sourceData,
    createdBy: ownerUid,
    copiedFromListId: sourceId,
    memberUids: [ownerUid],
    createdAt: now,
    updatedAt: now,
    lastActivityAt: now,
  });

  await db.collection('memberships').doc(`${ownerUid}_${target.id}`).set({
    uid: ownerUid,
    listId: target.id,
    displayName: profile.displayName,
    photoUrl: profile.photoUrl,
    joinedAt: now,
    lastUsedAt: now,
    archivedAt: null,
    muted: false,
  });

  const itemsQuery = options.activeItemsOnly
    ? db.collection('items').where('listId', '==', sourceId).where('status', '==', 'active')
    : db.collection('items').where('listId', '==', sourceId);
  const items = await itemsQuery.get();
  const itemIds = new Map<string, string>();
  for (const document of items.docs) {
    const reference = db.collection('items').doc();
    itemIds.set(document.id, reference.id);
    await reference.set({ ...document.data(), listId: target.id });
  }

  const products = await db.collection('listProducts').where('listId', '==', sourceId).get();
  const productIds = new Map<string, string>();
  for (const document of products.docs) {
    const reference = db.collection('listProducts').doc();
    productIds.set(document.id, reference.id);
    await reference.set({ ...document.data(), listId: target.id });
  }

  const places = await db.collection('places').where('listId', '==', sourceId).get();
  const placeIds = new Map<string, string>();
  for (const document of places.docs) {
    if (!options.includeArchivedPlaces && document.data().archivedAt) continue;
    const reference = db.collection('places').doc();
    placeIds.set(document.id, reference.id);
    await reference.set({ ...document.data(), listId: target.id });
  }

  const aliases = await db.collection('placeAliases').where('listId', '==', sourceId).get();
  for (const document of aliases.docs) {
    const data = document.data();
    const placeId = placeIds.get(data.placeId as string);
    const itemId = productIds.get(data.itemId as string);
    if (!placeId || !itemId) continue;
    await db
      .collection('placeAliases')
      .doc()
      .set({
        ...data,
        listId: target.id,
        placeId,
        itemId,
      });
  }

  if (options.includeReports) {
    const reports = await db.collection('reports').where('listId', '==', sourceId).get();
    for (const document of reports.docs) {
      const data = document.data();
      const lines = Array.isArray(data.lines) ? data.lines : [];
      await db
        .collection('reports')
        .doc()
        .set({
          ...data,
          listId: target.id,
          placeId: placeIds.get(data.placeId as string) ?? null,
          lines: lines.map((line: Record<string, unknown>) => ({
            ...line,
            itemId: typeof line.itemId === 'string' ? (itemIds.get(line.itemId) ?? null) : null,
          })),
        });
    }
  }

  return target.id;
}

async function deleteListCascade(listId: string): Promise<void> {
  for (const collectionName of [
    'items',
    'listProducts',
    'reports',
    'memberships',
    'places',
    'placeAliases',
  ]) {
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

async function purgeStoragePrefix(prefix: string): Promise<void> {
  try {
    await bucket.deleteFiles({ prefix, force: true });
  } catch (error) {
    logger.warn('Storage cleanup skipped', { prefix, error });
  }
}

export async function deleteAccountData(uid: string): Promise<void> {
  const memberships = await db.collection('memberships').where('uid', '==', uid).get();

  for (const membership of memberships.docs) {
    const listId = membership.data().listId as string;
    const members = await db.collection('memberships').where('listId', '==', listId).get();
    const others = members.docs.filter((member) => member.data().uid !== uid);
    if (others.length === 0) {
      await deleteListCascade(listId);
      continue;
    }
    const list = await db.collection('lists').doc(listId).get();
    if (list.exists) {
      const memberUids = (list.data()?.memberUids as string[] | undefined) ?? [];
      await list.ref.update({
        memberUids: memberUids.filter((memberUid) => memberUid !== uid),
        updatedAt: Timestamp.now(),
      });
    }
    await membership.ref.delete();
  }

  await clearAttribution(uid);

  const invites = await db.collection('invites').where('createdBy', '==', uid).get();
  await Promise.all(invites.docs.map((document) => document.ref.delete()));

  const digests = await db.collection('digests').where('uid', '==', uid).get();
  await Promise.all(digests.docs.map((document) => document.ref.delete()));

  const devices = await db.collection('users').doc(uid).collection('devices').get();
  await Promise.all(devices.docs.map((document) => document.ref.delete()));

  await deleteQuery(db.collection('webauthn_credentials').where('uid', '==', uid));
  await deleteQuery(db.collection('webauthn_challenges').where('uid', '==', uid));

  await Promise.all([
    db.collection('users').doc(uid).delete(),
    db.collection('userSecrets').doc(uid).delete(),
    db.collection('presence').doc(uid).delete(),
  ]);

  await purgeStoragePrefix(`avatars/${uid}/`);
  await purgeStoragePrefix('receipts/');

  await getAuth().deleteUser(uid);
}

export const health = onRequest({ region: REGION }, (_request, response) => {
  response.status(200).json({ ok: true, service: 'shopping-lists' });
});

function listIsles(value: unknown): Array<{ id: string; name: string; emoji: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter((isle): isle is Record<string, unknown> => typeof isle === 'object' && isle !== null)
    .map((isle) => ({
      id: typeof isle.id === 'string' ? isle.id : randomBytes(8).toString('hex'),
      name: typeof isle.name === 'string' ? isle.name.trim() : '',
      emoji: typeof isle.emoji === 'string' ? isle.emoji : '🛒',
    }))
    .filter((isle) => isle.name.length > 0);
}

export const createList = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const data = request.data as {
    name?: unknown;
    emoji?: unknown;
    isles?: unknown;
    currency?: unknown;
  };
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const emoji = typeof data.emoji === 'string' && data.emoji.length > 0 ? data.emoji : '🛒';
  const isles = listIsles(data.isles);
  const currency =
    typeof data.currency === 'string' && /^[A-Z]{3}$/.test(data.currency) ? data.currency : 'USD';

  if (name.length === 0 || name.length > 80) {
    throw new HttpsError('invalid-argument', 'List name must be 1 to 80 characters');
  }
  if (isles.length > 100) {
    throw new HttpsError('invalid-argument', 'Too many isles');
  }

  const now = Timestamp.now();
  const listRef = db.collection('lists').doc();
  const profile = await profileSnapshot(uid);
  await Promise.all([
    listRef.set({
      createdBy: uid,
      name,
      emoji,
      isles,
      currency,
      suppressedNames: [],
      memberUids: [uid],
      lastActivityAt: now,
      createdAt: now,
      updatedAt: now,
    }),
    db.collection('memberships').doc(`${uid}_${listRef.id}`).set({
      uid,
      listId: listRef.id,
      displayName: profile.displayName,
      photoUrl: profile.photoUrl,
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

  const targetId = await copyListFor(listId, source.data() ?? {}, uid, {
    activeItemsOnly: true,
    includeReports: false,
    includeArchivedPlaces: false,
  });

  return { listId: targetId };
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

  await deleteListCascade(listId);
  return { deleted: true };
});

export const lookupBarcode = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const data = request.data as { barcode?: unknown; locale?: unknown };
  const barcode = typeof data.barcode === 'string' ? data.barcode.replace(/\D/g, '') : '';
  const locale = typeof data.locale === 'string' ? data.locale : 'en-US';
  if (barcode.length < 6 || barcode.length > 14) {
    throw new HttpsError('invalid-argument', 'Invalid barcode');
  }

  const secrets = await db.collection('userSecrets').doc(uid).get();
  const barcodeReportKey = secrets.data()?.barcodeReportKey;
  const goUpcKey = secrets.data()?.goUpcKey;

  return {
    product: await lookupProduct(barcode, locale, {
      barcodeReportKey: typeof barcodeReportKey === 'string' ? barcodeReportKey : undefined,
      goUpcKey: typeof goUpcKey === 'string' ? goUpcKey : undefined,
    }),
  };
});

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function expenseLines(value: unknown) {
  return (Array.isArray(value) ? value : [])
    .filter((line): line is Record<string, unknown> => typeof line === 'object' && line !== null)
    .map((line) => ({
      name: typeof line.name === 'string' ? line.name.trim() : '',
      quantity: Math.max(0.001, finiteNumber(line.quantity, 1)),
      unit: typeof line.unit === 'string' ? line.unit : 'unit',
      unitPrice: finiteNumber(line.unitPrice),
      lineTotal: finiteNumber(line.lineTotal),
      itemId: typeof line.itemId === 'string' ? line.itemId : null,
      isleId: typeof line.isleId === 'string' ? line.isleId : null,
      matched: line.matched === true,
      isleName:
        typeof line.isleName === 'string' && line.isleName.trim().length > 0
          ? line.isleName.trim()
          : null,
      isleEmoji:
        typeof line.isleEmoji === 'string' && line.isleEmoji.trim().length > 0
          ? line.isleEmoji.trim()
          : null,
      sourceName:
        typeof line.sourceName === 'string' && line.sourceName.trim().length > 0
          ? line.sourceName.trim()
          : typeof line.name === 'string'
            ? line.name.trim()
            : null,
      brand:
        typeof line.brand === 'string' && line.brand.trim().length > 0 ? line.brand.trim() : null,
      barcode:
        typeof line.barcode === 'string' && line.barcode.trim().length > 0
          ? line.barcode.trim()
          : null,
    }))
    .filter((line) => line.name.length > 0);
}

async function resolveReportPlace(
  listId: string,
  data: Record<string, unknown>,
): Promise<{ id: string; name: string; cnpj: string | null } | null> {
  const placeId = typeof data.placeId === 'string' ? data.placeId : '';
  if (!placeId) return null;
  const place = await db.collection('places').doc(placeId).get();
  if (!place.exists) throw new HttpsError('invalid-argument', 'Place not found');
  if (place.data()?.listId !== listId) {
    throw new HttpsError('permission-denied', 'Place does not belong to this list');
  }
  return {
    id: placeId,
    name: typeof place.data()?.name === 'string' ? (place.data()?.name as string) : '',
    cnpj: typeof place.data()?.cnpj === 'string' ? (place.data()?.cnpj as string) : null,
  };
}

export const saveExpenseReport = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const data = request.data as Record<string, unknown>;
  const listId = typeof data.listId === 'string' ? data.listId : '';
  if (!listId) throw new HttpsError('invalid-argument', 'Missing list');

  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) throw new HttpsError('permission-denied', 'Not a list member');

  const profile = await profileSnapshot(uid);
  const source = data.source === 'manual' ? 'manual' : 'nfce';
  const lines = expenseLines(data.lines);
  const place = await resolveReportPlace(listId, data);

  const report = {
    listId,
    sessionStart: Timestamp.fromMillis(finiteNumber(data.sessionStart)),
    sessionEnd: Timestamp.fromMillis(finiteNumber(data.sessionEnd)),
    currency: typeof data.currency === 'string' ? data.currency : 'USD',
    receiptTotal: finiteNumber(data.receiptTotal),
    lineSum: lines.reduce((sum, line) => sum + line.lineTotal, 0),
    tax: finiteNumber(data.tax),
    tip: finiteNumber(data.tip),
    mismatch: data.mismatch === true,
    lines,
    photosDeleted: true,
    source,
    placeId: place?.id ?? null,
    placeName: place?.name ?? null,
    placeCnpj: place?.cnpj ?? null,
    model: source === 'nfce' ? 'nfce-sp' : 'manual',
    rawMetadata: null,
    createdBy: uid,
    createdByName: profile.displayName,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  };

  const reference = await db.collection('reports').add(report);
  return { reportId: reference.id };
});

export const updateExpenseReport = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const data = request.data as Record<string, unknown>;
  const reportId = typeof data.reportId === 'string' ? data.reportId : '';
  if (!reportId) throw new HttpsError('invalid-argument', 'Missing report');

  const reference = db.collection('reports').doc(reportId);
  const existing = await reference.get();
  if (!existing.exists) throw new HttpsError('not-found', 'Report not found');

  const listId = typeof existing.data()?.listId === 'string' ? existing.data()?.listId : '';
  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) throw new HttpsError('permission-denied', 'Not a list member');

  const lines = expenseLines(data.lines);
  const existingPlaceId =
    typeof existing.data()?.placeId === 'string' ? existing.data()?.placeId : null;
  const place = existingPlaceId
    ? {
        id: existingPlaceId,
        name: (existing.data()?.placeName as string | null | undefined) ?? null,
        cnpj: (existing.data()?.placeCnpj as string | null | undefined) ?? null,
      }
    : await resolveReportPlace(listId, data);
  await reference.update({
    currency: typeof data.currency === 'string' ? data.currency : 'USD',
    receiptTotal: finiteNumber(data.receiptTotal),
    lineSum: lines.reduce((sum, line) => sum + line.lineTotal, 0),
    tax: finiteNumber(data.tax),
    tip: finiteNumber(data.tip),
    mismatch: data.mismatch === true,
    lines,
    photosDeleted: true,
    placeId: place?.id ?? null,
    placeName: place?.name ?? null,
    placeCnpj: place?.cnpj ?? null,
    updatedAt: Timestamp.now(),
  });

  return { reportId };
});

export const recordItemChange = onDocumentWritten(
  { document: 'items/{itemId}', region: REGION },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    const data = after ?? before;
    if (!data) return;

    const listId = data.listId as string;
    const list = await db.collection('lists').doc(listId).get();
    if (!list.exists) return;

    const memberUids = (list.data()?.memberUids as string[] | undefined) ?? [];
    const actorUid =
      (after?.boughtBy as string | undefined) ??
      (after?.createdBy as string | undefined) ??
      (before?.boughtBy as string | undefined) ??
      (before?.createdBy as string | undefined) ??
      '';

    const action = !before
      ? 'added'
      : !after
        ? 'removed'
        : before.status !== after.status && after.status === 'bought'
          ? 'bought'
          : 'updated';
    const itemName = (after?.name ?? before?.name ?? '') as string;
    const actor = actorUid ? await profileSnapshot(actorUid) : { displayName: '', photoUrl: null };
    const now = Timestamp.now();

    await Promise.all(
      memberUids
        .filter((memberUid) => memberUid !== actorUid)
        .map(async (memberUid) => {
          const reference = db.collection('digests').doc(`${memberUid}_${listId}`);
          const existing = await reference.get();
          const existingEvents = Array.isArray(existing.data()?.events)
            ? (existing.data()?.events as Array<Record<string, unknown>>)
            : [];
          const events = [
            ...existingEvents,
            {
              action,
              itemName,
              actorName: actor.displayName,
              at: now,
            },
          ].slice(-20);

          await reference.set({
            uid: memberUid,
            listId,
            events,
            firstAt: existing.data()?.firstAt ?? now,
            updatedAt: now,
          });
        }),
    );
  },
);

export const sweepNotifications = onSchedule(
  { schedule: 'every minute', region: REGION, timeZone: 'UTC' },
  async () => {
    const digests = await db.collection('digests').limit(100).get();
    const now = Date.now();

    for (const digest of digests.docs) {
      const { uid, listId, firstAt } = digest.data() as {
        uid: string;
        listId: string;
        firstAt: Timestamp;
      };

      const [presence, user, membership, list] = await Promise.all([
        db.collection('presence').doc(uid).get(),
        db.collection('users').doc(uid).get(),
        db.collection('memberships').doc(`${uid}_${listId}`).get(),
        db.collection('lists').doc(listId).get(),
      ]);

      if (!membership.exists || membership.data()?.archivedAt || !list.exists) {
        await digest.ref.delete();
        continue;
      }

      const presenceData = presence.data();
      const updatedAt = presenceData?.updatedAt as Timestamp | undefined;
      const away =
        !presenceData ||
        presenceData.state === 'away' ||
        !updatedAt ||
        now - updatedAt.toMillis() > 60_000;
      const aged = firstAt ? now - firstAt.toMillis() >= 10 * 60 * 1000 : true;

      if (!away && !aged) continue;

      if (user.data()?.notificationsEnabled === false) {
        await digest.ref.delete();
        continue;
      }
      if (membership.data()?.muted) {
        await digest.ref.delete();
        continue;
      }

      const devices = await db.collection('users').doc(uid).collection('devices').get();
      const tokens = devices.docs
        .map((device) => device.data().fcmToken as string | undefined)
        .filter((token): token is string => typeof token === 'string' && token.length > 0);

      const events =
        (digest.data().events as Array<{
          action: string;
          itemName: string;
          actorName: string;
        }>) ?? [];
      const locale = user.data()?.locale === 'pt-BR' ? 'pt-BR' : 'en-US';
      const { title, body } = digestMessage(locale, list.data()?.name ?? '', events);
      const link = `/lists/${listId}`;

      if (tokens.length > 0) {
        try {
          await getMessaging().sendEachForMulticast({
            tokens,
            notification: { title, body },
            data: { url: link },
            webpush: {
              notification: {
                title,
                body,
                icon: 'https://listas.leobottaro.com/pwa-192x192.png?v=4',
                badge: 'https://listas.leobottaro.com/pwa-64x64.png',
                tag: `list-${listId}`,
                renotify: true,
                lang: locale,
              },
              fcmOptions: { link },
            },
          });
        } catch (error) {
          logger.warn('Push send failed', { uid, error });
        }
      }

      await digest.ref.delete();
    }
  },
);

export const sweepInvites = onSchedule(
  { schedule: 'every hour', region: REGION, timeZone: 'UTC' },
  async () => {
    const expired = await db.collection('invites').where('expiresAt', '<', Timestamp.now()).get();
    await Promise.all(expired.docs.map((document) => document.ref.delete()));
  },
);

export const createInvite = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const listId =
    typeof (request.data as { listId?: unknown }).listId === 'string'
      ? (request.data as { listId: string }).listId
      : '';
  if (!listId) throw new HttpsError('invalid-argument', 'Missing list');

  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) {
    throw new HttpsError('permission-denied', 'Not a list member');
  }

  await deleteQuery(db.collection('invites').where('listId', '==', listId));

  const token = randomBytes(32).toString('base64url');
  const now = Timestamp.now();
  const expiresAt = Timestamp.fromMillis(now.toMillis() + 7 * 24 * 60 * 60 * 1000);
  await db.collection('invites').doc(token).set({
    listId,
    createdBy: uid,
    expiresAt,
    createdAt: now,
  });

  return { token, expiresAt: expiresAt.toMillis() };
});

export const getActiveInvite = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const listId =
    typeof (request.data as { listId?: unknown }).listId === 'string'
      ? (request.data as { listId: string }).listId
      : '';
  if (!listId) throw new HttpsError('invalid-argument', 'Missing list');

  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) {
    throw new HttpsError('permission-denied', 'Not a list member');
  }

  const invites = await db.collection('invites').where('listId', '==', listId).limit(1).get();
  if (invites.empty) return { invite: null };

  const invite = invites.docs[0];
  const expiresAt = invite.data().expiresAt as Timestamp;
  if (expiresAt.toMillis() <= Date.now()) {
    await invite.ref.delete();
    return { invite: null };
  }

  return { invite: { token: invite.id, expiresAt: expiresAt.toMillis() } };
});

export const revokeInvite = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const listId =
    typeof (request.data as { listId?: unknown }).listId === 'string'
      ? (request.data as { listId: string }).listId
      : '';
  if (!listId) throw new HttpsError('invalid-argument', 'Missing list');

  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) {
    throw new HttpsError('permission-denied', 'Not a list member');
  }

  await deleteQuery(db.collection('invites').where('listId', '==', listId));
  return { revoked: true };
});

export const describeInvite = onCall(CALL_OPTIONS, async (request) => {
  const token =
    typeof (request.data as { token?: unknown }).token === 'string'
      ? (request.data as { token: string }).token
      : '';
  if (!token) throw new HttpsError('invalid-argument', 'Missing token');

  const invite = await db.collection('invites').doc(token).get();
  if (!invite.exists) throw new HttpsError('not-found', 'Invite not found');

  const expiresAt = invite.data()?.expiresAt as Timestamp;
  if (!expiresAt || expiresAt.toMillis() <= Date.now()) {
    return { expired: true };
  }

  const listId = invite.data()?.listId as string;
  const [list, members] = await Promise.all([
    db.collection('lists').doc(listId).get(),
    db.collection('memberships').where('listId', '==', listId).get(),
  ]);
  if (!list.exists) throw new HttpsError('not-found', 'List not found');

  return {
    expired: false,
    listId,
    listName: list.data()?.name ?? '',
    memberCount: members.size,
  };
});

export const joinList = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const token =
    typeof (request.data as { token?: unknown }).token === 'string'
      ? (request.data as { token: string }).token
      : '';
  if (!token) throw new HttpsError('invalid-argument', 'Missing token');

  const invite = await db.collection('invites').doc(token).get();
  if (!invite.exists) throw new HttpsError('not-found', 'Invite not found');

  const expiresAt = invite.data()?.expiresAt as Timestamp;
  if (!expiresAt || expiresAt.toMillis() <= Date.now()) {
    throw new HttpsError('failed-precondition', 'Invite expired');
  }

  const listId = invite.data()?.listId as string;
  const existing = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (existing.exists) return { listId };

  const list = await db.collection('lists').doc(listId).get();
  if (!list.exists) throw new HttpsError('not-found', 'List not found');

  const now = Timestamp.now();
  const profile = await profileSnapshot(uid);
  const memberUids = (list.data()?.memberUids as string[] | undefined) ?? [];

  await Promise.all([
    db.collection('memberships').doc(`${uid}_${listId}`).set({
      uid,
      listId,
      displayName: profile.displayName,
      photoUrl: profile.photoUrl,
      joinedAt: now,
      lastUsedAt: now,
      archivedAt: null,
      muted: false,
    }),
    list.ref.update({
      memberUids: [...new Set([...memberUids, uid])],
      lastActivityAt: now,
      updatedAt: now,
    }),
  ]);

  return { listId };
});

export const leaveList = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const listId =
    typeof (request.data as { listId?: unknown }).listId === 'string'
      ? (request.data as { listId: string }).listId
      : '';
  if (!listId) throw new HttpsError('invalid-argument', 'Missing list');

  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) throw new HttpsError('not-found', 'Not a member');

  const list = await db.collection('lists').doc(listId).get();
  const members = await db.collection('memberships').where('listId', '==', listId).get();
  if (members.size <= 1) {
    await deleteListCascade(listId);
    return { left: true, listDeleted: true };
  }

  const memberUids = (list.data()?.memberUids as string[] | undefined) ?? [];
  const now = Timestamp.now();

  await Promise.all([
    membership.ref.delete(),
    list.ref.update({
      memberUids: memberUids.filter((memberUid) => memberUid !== uid),
      lastActivityAt: now,
      updatedAt: now,
    }),
  ]);

  return { left: true, listDeleted: false };
});

export const removeMember = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const data = request.data as { listId?: unknown; memberUid?: unknown };
  const listId = typeof data.listId === 'string' ? data.listId : '';
  const memberUid = typeof data.memberUid === 'string' ? data.memberUid : '';
  if (!listId || !memberUid) throw new HttpsError('invalid-argument', 'Missing member');

  const ownership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!ownership.exists) {
    throw new HttpsError('permission-denied', 'Not a list member');
  }
  if (memberUid === uid) throw new HttpsError('invalid-argument', 'Cannot remove yourself');

  const target = await db.collection('memberships').doc(`${memberUid}_${listId}`).get();
  if (!target.exists) throw new HttpsError('not-found', 'Member not found');

  const list = await db.collection('lists').doc(listId).get();
  if (!list.exists) throw new HttpsError('not-found', 'List not found');

  const copyId = await copyListFor(listId, list.data() ?? {}, memberUid, {
    activeItemsOnly: false,
    includeReports: true,
    includeArchivedPlaces: true,
  });

  const memberUids = (list.data()?.memberUids as string[] | undefined) ?? [];
  const now = Timestamp.now();
  await Promise.all([
    target.ref.delete(),
    list.ref.update({
      memberUids: memberUids.filter((memberUidValue) => memberUidValue !== memberUid),
      lastActivityAt: now,
      updatedAt: now,
    }),
  ]);

  return { removed: true, copyListId: copyId };
});

function normalizeCatalogName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const EXAMPLE_CNPJ = '47508411008300';
const EXAMPLE_PLACE_NAME = 'CIA BRASILEIRA DE DISTRIBUICAO';
const PLACE_MODEL_VERSION = 3;

export const migratePlaceModel = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const user = await db.collection('users').doc(uid).get();
  if (user.data()?.placeModelVersion === PLACE_MODEL_VERSION) {
    return { migrated: false, version: PLACE_MODEL_VERSION };
  }

  const lists = await db.collection('lists').get();

  for (const list of lists.docs) {
    const data = list.data();
    const oldPlaceId = typeof data.placeId === 'string' ? data.placeId : '';
    const oldPlace = oldPlaceId ? await db.collection('places').doc(oldPlaceId).get() : null;
    const oldPlaceData = oldPlace?.data();
    const isles = Array.isArray(data.isles)
      ? data.isles
      : Array.isArray(oldPlaceData?.isles)
        ? oldPlaceData?.isles
        : [];
    const emoji =
      typeof data.emoji === 'string'
        ? data.emoji
        : typeof oldPlaceData?.emoji === 'string'
          ? oldPlaceData.emoji
          : '🛒';
    const createdBy =
      typeof data.createdBy === 'string'
        ? data.createdBy
        : typeof data.ownerId === 'string'
          ? data.ownerId
          : '';

    let newPlaceId = '';
    if (oldPlaceId) {
      const existing = await db.collection('places').where('listId', '==', list.id).limit(1).get();
      if (!existing.empty) {
        newPlaceId = existing.docs[0].id;
      } else {
        newPlaceId = `migrated_${list.id}`;
        await db
          .collection('places')
          .doc(newPlaceId)
          .set({
            listId: list.id,
            cnpj: EXAMPLE_CNPJ,
            name: EXAMPLE_PLACE_NAME,
            archivedAt: null,
            lastUsedAt: null,
            createdBy,
            createdAt: data.createdAt ?? Timestamp.now(),
            updatedAt: Timestamp.now(),
          });
      }
    }

    await list.ref.update({
      ...(createdBy ? { createdBy } : {}),
      emoji,
      isles,
      suppressedNames: Array.isArray(data.suppressedNames) ? data.suppressedNames : [],
      placeId: FieldValue.delete(),
      ownerId: FieldValue.delete(),
      updatedAt: Timestamp.now(),
    });

    if (!oldPlaceId || !newPlaceId) continue;

    const oldAliases = await db.collection('placeAliases').where('placeId', '==', oldPlaceId).get();
    for (const alias of oldAliases.docs) {
      const aliasData = alias.data();
      const name = typeof aliasData.name === 'string' ? aliasData.name : '';
      if (!name) continue;
      const normalizedName = normalizeCatalogName(name);

      const catalog = await db
        .collection('listProducts')
        .where('listId', '==', list.id)
        .where('normalizedName', '==', normalizedName)
        .limit(1)
        .get();
      let itemId = catalog.docs[0]?.id ?? '';
      if (!itemId) {
        const reference = db.collection('listProducts').doc();
        itemId = reference.id;
        await reference.set({
          listId: list.id,
          name,
          normalizedName,
          barcode: null,
          brand: typeof aliasData.brand === 'string' ? aliasData.brand : null,
          imageUrl: null,
          lastIsleId: typeof aliasData.isleId === 'string' ? aliasData.isleId : null,
          lastQuantity: { value: 1, unit: 'unit' },
          product: null,
          useCount: typeof aliasData.useCount === 'number' ? aliasData.useCount : 0,
          lastUsedAt: aliasData.lastUsedAt ?? null,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        });
      }

      await db
        .collection('placeAliases')
        .doc(`migrated_${alias.id}`)
        .set({
          listId: list.id,
          placeId: newPlaceId,
          receiptName: aliasData.receiptName ?? name,
          normalizedReceiptName: aliasData.normalizedReceiptName ?? normalizeCatalogName(name),
          itemId,
          useCount: typeof aliasData.useCount === 'number' ? aliasData.useCount : 0,
          lastUsedAt: aliasData.lastUsedAt ?? null,
        });
    }
  }

  const memberships = await db.collection('memberships').get();
  await Promise.all(
    memberships.docs.map((membership) => membership.ref.update({ role: FieldValue.delete() })),
  );

  const aliases = await db.collection('placeAliases').get();
  await Promise.all(
    aliases.docs.filter((alias) => !alias.data().listId).map((alias) => alias.ref.delete()),
  );

  const products = await db.collection('listProducts').get();
  await Promise.all(
    products.docs
      .filter((product) => {
        const data = product.data();
        return !data.barcode && typeof data.product?.barcode === 'string' && data.product.barcode;
      })
      .map((product) =>
        product.ref.update({
          barcode: product.data().product.barcode,
          updatedAt: Timestamp.now(),
        }),
      ),
  );

  const places = await db.collection('places').get();
  await Promise.all(
    places.docs.filter((place) => !place.data().listId).map((place) => place.ref.delete()),
  );

  const secrets = await db.collection('userSecrets').get();
  await Promise.all(
    secrets.docs.map((secret) => secret.ref.update({ openRouterKey: FieldValue.delete() })),
  );

  const users = await db.collection('users').get();
  await Promise.all(
    users.docs.map((profile) =>
      profile.ref.update({
        hasOpenRouterKey: FieldValue.delete(),
        placeModelVersion: PLACE_MODEL_VERSION,
        updatedAt: Timestamp.now(),
      }),
    ),
  );

  return { migrated: true, version: PLACE_MODEL_VERSION };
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

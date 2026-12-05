import { randomBytes } from 'node:crypto';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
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
): Promise<string> {
  const now = Timestamp.now();
  const target = db.collection('lists').doc();
  const profile = await profileSnapshot(ownerUid);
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
    displayName: profile.displayName,
    photoUrl: profile.photoUrl,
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

  await deleteQuery(db.collection('webauthn_credentials').where('uid', '==', uid));
  await deleteQuery(db.collection('webauthn_challenges').where('uid', '==', uid));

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
  const profile = await profileSnapshot(uid);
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

  const now = Timestamp.now();
  const target = db.collection('lists').doc();
  const profile = await profileSnapshot(uid);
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
      displayName: profile.displayName || (membership.data()?.displayName ?? ''),
      photoUrl: profile.photoUrl ?? membership.data()?.photoUrl ?? null,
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

type ProductInfo = {
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  nutriScore: string | null;
  novaGroup: number | null;
  allergens: string[];
  ingredients: string | null;
  quantityLabel: string | null;
  nutrition: Record<string, number> | null;
};

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function offProduct(barcode: string, data: Record<string, unknown>): ProductInfo | null {
  if (!data || Object.keys(data).length === 0) return null;
  const nutriments = (data.nutriments as Record<string, unknown> | undefined) ?? {};
  const number = (key: string): number | undefined => {
    const value = nutriments[key];
    return typeof value === 'number' ? value : undefined;
  };
  const nutrition = Object.fromEntries(
    Object.entries({
      energyKcal: number('energy-kcal_100g'),
      fat: number('fat_100g'),
      saturatedFat: number('saturated-fat_100g'),
      carbohydrates: number('carbohydrates_100g'),
      sugars: number('sugars_100g'),
      proteins: number('proteins_100g'),
      salt: number('salt_100g'),
    }).filter(([, value]) => value !== undefined),
  ) as Record<string, number>;
  const allergens = Array.isArray(data.allergens_tags)
    ? data.allergens_tags
        .filter((value): value is string => typeof value === 'string')
        .map((value) => value.split(':').pop() ?? value)
    : [];

  return {
    barcode,
    name:
      textOrNull(data.product_name) ??
      textOrNull(data.product_name_pt) ??
      textOrNull(data.product_name_en) ??
      barcode,
    brand: textOrNull(data.brands),
    imageUrl: textOrNull(data.image_front_url) ?? textOrNull(data.image_url),
    nutriScore: textOrNull(data.nutriscore_grade)?.toLowerCase() ?? null,
    novaGroup: typeof data.nova_group === 'number' ? data.nova_group : null,
    allergens,
    ingredients:
      textOrNull(data.ingredients_text) ??
      textOrNull(data.ingredients_text_pt) ??
      textOrNull(data.ingredients_text_en),
    quantityLabel: textOrNull(data.quantity),
    nutrition: Object.values(nutrition).some((value) => value !== undefined) ? nutrition : null,
  };
}

async function lookupOpenFoodFacts(barcode: string, locale: string): Promise<ProductInfo | null> {
  const fields = [
    'product_name',
    'product_name_pt',
    'product_name_en',
    'brands',
    'image_front_url',
    'image_url',
    'nutriscore_grade',
    'nova_group',
    'allergens_tags',
    'ingredients_text',
    'ingredients_text_pt',
    'ingredients_text_en',
    'quantity',
    'nutriments',
  ].join(',');
  const url = `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?lc=${encodeURIComponent(locale)}&fields=${fields}`;
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ShoppingLists/0.1 (listas.leobottaro.com)' },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { product?: Record<string, unknown> };
    return body.product ? offProduct(barcode, body.product) : null;
  } catch (error) {
    logger.warn('Open Food Facts lookup failed', { barcode, error });
    return null;
  }
}

async function lookupBarcodeReport(barcode: string, apiKey: string): Promise<ProductInfo | null> {
  try {
    const response = await fetch(
      `https://barcodereport.com/api/search_barcode?barcode=${encodeURIComponent(barcode)}`,
      { headers: { Authorization: `Bearer ${apiKey}` } },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as Record<string, unknown>;
    const title = textOrNull(body.title) ?? textOrNull(body.name);
    if (!title) return null;
    const image = textOrNull(body.image) ?? textOrNull(body.image_url);
    return {
      barcode,
      name: title,
      brand: textOrNull(body.brand),
      imageUrl: image,
      nutriScore: null,
      novaGroup: null,
      allergens: [],
      ingredients: null,
      quantityLabel: textOrNull(body.quantity),
      nutrition: null,
    };
  } catch (error) {
    logger.warn('BarcodeReport lookup failed', { barcode, error });
    return null;
  }
}

export const lookupBarcode = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const data = request.data as { barcode?: unknown; locale?: unknown };
  const barcode = typeof data.barcode === 'string' ? data.barcode.replace(/\D/g, '') : '';
  const locale = typeof data.locale === 'string' ? data.locale : 'en-US';
  if (barcode.length < 6 || barcode.length > 14) {
    throw new HttpsError('invalid-argument', 'Invalid barcode');
  }

  const [user, secrets] = await Promise.all([
    db.collection('users').doc(uid).get(),
    db.collection('userSecrets').doc(uid).get(),
  ]);
  const provider =
    user.data()?.barcodeProvider === 'barcodereport' ? 'barcodereport' : 'openfoodfacts';

  if (provider === 'openfoodfacts') {
    return { product: await lookupOpenFoodFacts(barcode, locale), provider };
  }

  const apiKey = secrets.data()?.barcodeReportKey as string | undefined;
  if (!apiKey) {
    throw new HttpsError('failed-precondition', 'BarcodeReport key missing');
  }

  return {
    product:
      (await lookupBarcodeReport(barcode, apiKey)) ?? (await lookupOpenFoodFacts(barcode, locale)),
    provider,
  };
});

type ReceiptLine = {
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
};

const RECEIPT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['currency', 'total', 'tax', 'tip', 'lines'],
  properties: {
    currency: { type: 'string' },
    total: { type: 'number' },
    tax: { type: 'number' },
    tip: { type: 'number' },
    lines: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'quantity', 'unit', 'unitPrice', 'lineTotal'],
        properties: {
          name: { type: 'string' },
          quantity: { type: 'number' },
          unit: { type: 'string' },
          unitPrice: { type: 'number' },
          lineTotal: { type: 'number' },
        },
      },
    },
  },
};

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function receiptLines(value: unknown): ReceiptLine[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((line): line is Record<string, unknown> => typeof line === 'object' && line !== null)
    .map((line) => ({
      name: typeof line.name === 'string' ? line.name.trim() : '',
      quantity: Math.max(0.001, finiteNumber(line.quantity, 1)),
      unit: typeof line.unit === 'string' ? line.unit : 'unit',
      unitPrice: finiteNumber(line.unitPrice),
      lineTotal: finiteNumber(line.lineTotal),
    }))
    .filter((line) => line.name.length > 0);
}

export const priceSession = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const data = request.data as {
    listId?: unknown;
    paths?: unknown;
    keepPhotos?: unknown;
  };
  const listId = typeof data.listId === 'string' ? data.listId : '';
  const paths = Array.isArray(data.paths)
    ? data.paths.filter((path): path is string => typeof path === 'string')
    : [];
  if (!listId || paths.length === 0 || paths.length > 8) {
    throw new HttpsError('invalid-argument', 'Invalid receipt photos');
  }

  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) throw new HttpsError('permission-denied', 'Not a list member');

  const secrets = await db.collection('userSecrets').doc(uid).get();
  const apiKey = secrets.data()?.openRouterKey as string | undefined;
  if (!apiKey) throw new HttpsError('failed-precondition', 'OpenRouter key missing');

  const prefix = `receipts/${listId}/${uid}/`;
  if (paths.some((path) => !path.startsWith(prefix))) {
    throw new HttpsError('invalid-argument', 'Invalid receipt path');
  }

  const images = await Promise.all(
    paths.map(async (path) => {
      const [buffer] = await bucket.file(path).download();
      return `data:image/jpeg;base64,${buffer.toString('base64')}`;
    }),
  );

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://listas.leobottaro.com',
      'X-Title': 'Shopping Lists',
    },
    body: JSON.stringify({
      model: 'deepseek/deepseek-v4.1-flash-1017',
      temperature: 0,
      messages: [
        {
          role: 'system',
          content:
            'Extract every purchased line from these receipt photos. Use the receipt currency. Quantities and unit prices must be numbers. Include discounts as negative priced lines only when the receipt shows them. Do not invent items.',
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Return the receipt total, tax, tip and line items.' },
            ...images.map((url) => ({ type: 'image_url', image_url: { url } })),
          ],
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'receipt', strict: true, schema: RECEIPT_SCHEMA },
      },
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    logger.error('OpenRouter request failed', { status: response.status, body });
    throw new HttpsError(
      response.status === 429 ? 'resource-exhausted' : 'internal',
      'Receipt analysis failed',
    );
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new HttpsError('internal', 'Empty AI response');

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(content) as Record<string, unknown>;
  } catch {
    throw new HttpsError('internal', 'Invalid AI response');
  }

  if (!data.keepPhotos) {
    await Promise.all(
      paths.map((path) =>
        bucket
          .file(path)
          .delete()
          .catch(() => undefined),
      ),
    );
  }

  return {
    currency: typeof parsed.currency === 'string' ? parsed.currency.toUpperCase() : '',
    total: finiteNumber(parsed.total),
    tax: finiteNumber(parsed.tax),
    tip: finiteNumber(parsed.tip),
    lines: receiptLines(parsed.lines),
    photosDeleted: !data.keepPhotos,
  };
});

export const saveExpenseReport = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const data = request.data as Record<string, unknown>;
  const listId = typeof data.listId === 'string' ? data.listId : '';
  if (!listId) throw new HttpsError('invalid-argument', 'Missing list');

  const membership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!membership.exists) throw new HttpsError('permission-denied', 'Not a list member');

  const profile = await profileSnapshot(uid);
  const lines = (Array.isArray(data.lines) ? data.lines : [])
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
    }))
    .filter((line) => line.name.length > 0);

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
    photosDeleted: data.photosDeleted !== false,
    model: 'deepseek/deepseek-v4.1-flash-1017',
    rawMetadata: null,
    createdBy: uid,
    createdByName: profile.displayName,
    createdAt: Timestamp.now(),
  };

  const reference = await db.collection('reports').add(report);
  return { reportId: reference.id };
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

const DIGEST_COPY = {
  'en-US': {
    title: (count: number, listName: string) => `${count} changes in ${listName}`,
    added: (name: string) => `added ${name}`,
    bought: (name: string) => `bought ${name}`,
    updated: (name: string) => `updated ${name}`,
    removed: (name: string) => `removed ${name}`,
  },
  'pt-BR': {
    title: (count: number, listName: string) => `${count} mudanças em ${listName}`,
    added: (name: string) => `adicionou ${name}`,
    bought: (name: string) => `comprou ${name}`,
    updated: (name: string) => `atualizou ${name}`,
    removed: (name: string) => `removou ${name}`,
  },
};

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
      const copy = DIGEST_COPY[locale];
      const title = copy.title(events.length, list.data()?.name ?? '');
      const actionCopy = {
        added: copy.added,
        bought: copy.bought,
        updated: copy.updated,
        removed: copy.removed,
      };
      const body = events
        .slice(-4)
        .map((change) => {
          const action = actionCopy[change.action as keyof typeof actionCopy] ?? actionCopy.updated;
          const text = action(change.itemName);
          return change.actorName ? `${change.actorName} ${text}` : text;
        })
        .join(', ');

      if (tokens.length > 0) {
        try {
          await getMessaging().sendEachForMulticast({
            tokens,
            notification: { title, body },
            data: { url: `/lists/${listId}` },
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
  if (!membership.exists || membership.data()?.role !== 'owner') {
    throw new HttpsError('permission-denied', 'Only the owner can invite');
  }

  await deleteQuery(db.collection('invites').where('listId', '==', listId));

  const token = randomBytes(32).toString('base64url');
  const now = Timestamp.now();
  const expiresAt = Timestamp.fromMillis(now.toMillis() + 7 * 24 * 60 * 60 * 1000);
  await db.collection('invites').doc(token).set({
    listId,
    ownerId: uid,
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
  if (!membership.exists || membership.data()?.role !== 'owner') {
    throw new HttpsError('permission-denied', 'Only the owner can see the invite');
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
  if (!membership.exists || membership.data()?.role !== 'owner') {
    throw new HttpsError('permission-denied', 'Only the owner can revoke');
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

  const placeId = list.data()?.placeId as string;
  const place = placeId ? await db.collection('places').doc(placeId).get() : null;
  const ownerProfile = await profileSnapshot(list.data()?.ownerId as string);

  return {
    expired: false,
    listId,
    listName: list.data()?.name ?? '',
    placeName: place?.exists ? (place.data()?.name ?? '') : '',
    placeEmoji: place?.exists ? (place.data()?.emoji ?? '🛒') : '🛒',
    memberCount: members.size,
    ownerName: ownerProfile.displayName,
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
      role: 'member',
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
  if (membership.data()?.role === 'owner') {
    throw new HttpsError('failed-precondition', 'The owner cannot leave');
  }

  const list = await db.collection('lists').doc(listId).get();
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

  return { left: true };
});

export const removeMember = onCall(CALL_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required');

  const data = request.data as { listId?: unknown; memberUid?: unknown };
  const listId = typeof data.listId === 'string' ? data.listId : '';
  const memberUid = typeof data.memberUid === 'string' ? data.memberUid : '';
  if (!listId || !memberUid) throw new HttpsError('invalid-argument', 'Missing member');

  const ownership = await db.collection('memberships').doc(`${uid}_${listId}`).get();
  if (!ownership.exists || ownership.data()?.role !== 'owner') {
    throw new HttpsError('permission-denied', 'Only the owner can remove members');
  }
  if (memberUid === uid) throw new HttpsError('invalid-argument', 'Cannot remove yourself');

  const target = await db.collection('memberships').doc(`${memberUid}_${listId}`).get();
  if (!target.exists) throw new HttpsError('not-found', 'Member not found');

  const list = await db.collection('lists').doc(listId).get();
  if (!list.exists) throw new HttpsError('not-found', 'List not found');

  const copyId = await copyListFor(listId, list.data() ?? {}, memberUid);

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

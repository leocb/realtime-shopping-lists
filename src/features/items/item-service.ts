import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/db';
import { normalizeName, productDocId } from './normalize';
import type { CatalogEntry, Item, ItemDraft, ProductInfo, Quantity, Unit } from './types';

function mapItem(id: string, data: Record<string, unknown>): Item {
  const quantity = (data.quantity as Partial<Quantity>) ?? {};
  return {
    id,
    listId: typeof data.listId === 'string' ? data.listId : '',
    isleId: typeof data.isleId === 'string' ? data.isleId : null,
    name: typeof data.name === 'string' ? data.name : '',
    normalizedName: typeof data.normalizedName === 'string' ? data.normalizedName : '',
    quantity: {
      value: typeof quantity.value === 'number' ? quantity.value : 1,
      unit: (quantity.unit as Unit) ?? 'unit',
    },
    status: data.status === 'bought' ? 'bought' : 'active',
    boughtAt: (data.boughtAt as Item['boughtAt']) ?? null,
    boughtBy: typeof data.boughtBy === 'string' ? data.boughtBy : null,
    boughtByName: typeof data.boughtByName === 'string' ? data.boughtByName : null,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdByName: typeof data.createdByName === 'string' ? data.createdByName : '',
    createdByPhotoUrl: typeof data.createdByPhotoUrl === 'string' ? data.createdByPhotoUrl : null,
    product: (data.product as ProductInfo | null) ?? null,
    createdAt: (data.createdAt as Item['createdAt']) ?? null,
    updatedAt: (data.updatedAt as Item['updatedAt']) ?? null,
  };
}

function mapCatalog(id: string, data: Record<string, unknown>): CatalogEntry {
  const quantity = (data.lastQuantity as Partial<Quantity>) ?? {};
  return {
    id,
    listId: typeof data.listId === 'string' ? data.listId : '',
    name: typeof data.name === 'string' ? data.name : '',
    normalizedName: typeof data.normalizedName === 'string' ? data.normalizedName : '',
    barcode: typeof data.barcode === 'string' ? data.barcode : null,
    brand: typeof data.brand === 'string' ? data.brand : null,
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : null,
    lastIsleId: typeof data.lastIsleId === 'string' ? data.lastIsleId : null,
    lastQuantity: {
      value: typeof quantity.value === 'number' ? quantity.value : 1,
      unit: (quantity.unit as Unit) ?? 'unit',
    },
    product: (data.product as ProductInfo | null) ?? null,
    useCount: typeof data.useCount === 'number' ? data.useCount : 0,
    lastUsedAt: (data.lastUsedAt as CatalogEntry['lastUsedAt']) ?? null,
  };
}

export function subscribeItems(listId: string, onChange: (items: Item[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'items'), where('listId', '==', listId)),
    (snapshot) => onChange(snapshot.docs.map((document) => mapItem(document.id, document.data()))),
    () => onChange([]),
  );
}

export function subscribeCatalog(
  listId: string,
  onChange: (entries: CatalogEntry[]) => void,
): () => void {
  return onSnapshot(
    query(collection(db, 'listProducts'), where('listId', '==', listId)),
    (snapshot) =>
      onChange(snapshot.docs.map((document) => mapCatalog(document.id, document.data()))),
    () => onChange([]),
  );
}

export async function upsertCatalogEntry(
  listId: string,
  draft: ItemDraft,
  identity: string,
  previousUseCount = 0,
): Promise<void> {
  const normalizedName = normalizeName(draft.name);
  const id = productDocId(listId, identity);
  const reference = doc(db, 'listProducts', id);

  await setDoc(
    reference,
    {
      listId,
      name: draft.name.trim(),
      normalizedName,
      barcode: null,
      brand: null,
      imageUrl: null,
      lastIsleId: draft.isleId,
      lastQuantity: draft.quantity,
      product: draft.product ?? null,
      useCount: previousUseCount + 1,
      lastUsedAt: serverTimestamp(),
      ...(previousUseCount === 0 ? { createdAt: serverTimestamp() } : {}),
    },
    { merge: true },
  );
}

export async function addItem(
  listId: string,
  draft: ItemDraft,
  profile: { uid: string; displayName: string; photoUrl: string | null },
): Promise<string> {
  const normalizedName = normalizeName(draft.name);
  const reference = await addDoc(collection(db, 'items'), {
    listId,
    isleId: draft.isleId,
    name: draft.name.trim(),
    normalizedName,
    quantity: draft.quantity,
    status: 'active',
    boughtAt: null,
    boughtBy: null,
    boughtByName: null,
    createdBy: profile.uid,
    createdByName: profile.displayName,
    createdByPhotoUrl: profile.photoUrl,
    product: draft.product ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return reference.id;
}

export async function updateItem(itemId: string, draft: ItemDraft): Promise<void> {
  await updateDoc(doc(db, 'items', itemId), {
    name: draft.name.trim(),
    normalizedName: normalizeName(draft.name),
    isleId: draft.isleId,
    quantity: draft.quantity,
    product: draft.product ?? null,
    updatedAt: serverTimestamp(),
  });
}

export async function removeItem(itemId: string): Promise<void> {
  await deleteDoc(doc(db, 'items', itemId));
}

export async function buyItem(
  itemId: string,
  profile: { uid: string; displayName: string },
): Promise<void> {
  await updateDoc(doc(db, 'items', itemId), {
    status: 'bought',
    boughtAt: serverTimestamp(),
    boughtBy: profile.uid,
    boughtByName: profile.displayName,
    updatedAt: serverTimestamp(),
  });
}

export async function undoPurchase(itemId: string): Promise<void> {
  await updateDoc(doc(db, 'items', itemId), {
    status: 'active',
    boughtAt: null,
    boughtBy: null,
    boughtByName: null,
    updatedAt: serverTimestamp(),
  });
}

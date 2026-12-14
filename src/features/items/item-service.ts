import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/db';
import { lookupBarcodeRemote } from './barcode-service';
import { normalizeName } from './normalize';
import type { CatalogEntry, Item, ItemDraft, ProductInfo, Quantity, Unit } from './types';

function mapItem(id: string, data: Record<string, unknown>): Item {
  const quantity = (data.quantity as Partial<Quantity>) ?? {};
  return {
    id,
    listId: typeof data.listId === 'string' ? data.listId : '',
    isleId: typeof data.isleId === 'string' ? data.isleId : null,
    name: typeof data.name === 'string' ? data.name : '',
    normalizedName: typeof data.normalizedName === 'string' ? data.normalizedName : '',
    brand: typeof data.brand === 'string' && data.brand.length > 0 ? data.brand : null,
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

export function findCatalogEntry(
  catalog: CatalogEntry[],
  draft: Pick<ItemDraft, 'name' | 'product'>,
): CatalogEntry | null {
  const barcode = draft.product?.barcode ?? null;
  if (barcode) {
    const byBarcode = catalog.find((entry) => entry.barcode === barcode);
    if (byBarcode) return byBarcode;
  }

  const normalizedName = normalizeName(draft.name);
  const byName = catalog
    .filter((entry) => entry.normalizedName === normalizedName)
    .sort(
      (left, right) =>
        Number(Boolean(left.barcode)) - Number(Boolean(right.barcode)) ||
        right.useCount - left.useCount,
    );
  return byName[0] ?? null;
}

export async function refreshCatalogProduct(
  entry: CatalogEntry,
  locale: string,
): Promise<ProductInfo | null> {
  if (!entry.barcode) return null;
  const product = await lookupBarcodeRemote(entry.barcode, locale);
  if (!product) return null;

  await updateDoc(doc(db, 'listProducts', entry.id), {
    product,
    imageUrl: product.imageUrl ?? entry.imageUrl,
    brand: entry.brand?.trim() || product.brand || null,
    updatedAt: serverTimestamp(),
  });

  return product;
}

export async function upsertCatalogEntry(
  listId: string,
  draft: ItemDraft,
  existing: CatalogEntry | null = null,
): Promise<string> {
  const normalizedName = normalizeName(draft.name);
  const fields = {
    listId,
    name: draft.name.trim(),
    normalizedName,
    barcode: draft.product?.barcode ?? existing?.barcode ?? null,
    brand: draft.brand?.trim() || existing?.brand || existing?.product?.brand || null,
    imageUrl: draft.product?.imageUrl ?? existing?.imageUrl ?? null,
    lastIsleId: draft.isleId,
    lastQuantity: draft.quantity,
    product: draft.product ?? existing?.product ?? null,
    useCount: (existing?.useCount ?? 0) + 1,
    lastUsedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (existing) {
    await updateDoc(doc(db, 'listProducts', existing.id), fields);
    return existing.id;
  }

  const reference = await addDoc(collection(db, 'listProducts'), {
    ...fields,
    createdAt: serverTimestamp(),
  });
  return reference.id;
}

export async function updateCatalogEntry(
  itemId: string,
  draft: Pick<ItemDraft, 'name' | 'brand' | 'isleId'>,
): Promise<void> {
  await updateDoc(doc(db, 'listProducts', itemId), {
    name: draft.name.trim(),
    normalizedName: normalizeName(draft.name),
    brand: draft.brand?.trim() || null,
    lastIsleId: draft.isleId,
    updatedAt: serverTimestamp(),
  });
}

export async function dissociateCatalogBarcode(entry: CatalogEntry): Promise<void> {
  await updateDoc(doc(db, 'listProducts', entry.id), {
    barcode: null,
    ...(entry.product ? { 'product.barcode': null } : {}),
    updatedAt: serverTimestamp(),
  });
}

export async function removeCatalogEntry(productId: string): Promise<void> {
  await deleteDoc(doc(db, 'listProducts', productId));
}

export async function addItem(
  listId: string,
  draft: ItemDraft,
  profile: { uid: string; displayName: string },
): Promise<string> {
  const normalizedName = normalizeName(draft.name);
  const reference = await addDoc(collection(db, 'items'), {
    listId,
    isleId: draft.isleId,
    name: draft.name.trim(),
    normalizedName,
    brand: draft.brand?.trim() || draft.product?.brand || null,
    quantity: draft.quantity,
    status: 'active',
    boughtAt: null,
    boughtBy: null,
    boughtByName: null,
    createdBy: profile.uid,
    createdByName: profile.displayName,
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
    brand: draft.brand?.trim() || draft.product?.brand || null,
    quantity: draft.quantity,
    product: draft.product ?? null,
    updatedAt: serverTimestamp(),
  });
}

export async function addPurchasedItem(
  listId: string,
  draft: ItemDraft,
  profile: { uid: string; displayName: string },
  boughtAt?: Date,
): Promise<string> {
  const reference = await addDoc(collection(db, 'items'), {
    listId,
    isleId: draft.isleId,
    name: draft.name.trim(),
    normalizedName: normalizeName(draft.name),
    brand: draft.brand?.trim() || draft.product?.brand || null,
    quantity: draft.quantity,
    status: 'bought',
    boughtAt: boughtAt ? Timestamp.fromDate(boughtAt) : serverTimestamp(),
    boughtBy: profile.uid,
    boughtByName: profile.displayName,
    createdBy: profile.uid,
    createdByName: profile.displayName,
    product: draft.product ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return reference.id;
}

export async function removeItem(itemId: string): Promise<void> {
  await deleteDoc(doc(db, 'items', itemId));
}

export async function restoreItem(item: Item): Promise<void> {
  await addDoc(collection(db, 'items'), {
    listId: item.listId,
    isleId: item.isleId,
    name: item.name,
    normalizedName: item.normalizedName,
    brand: item.brand,
    quantity: item.quantity,
    status: item.status,
    boughtAt: item.boughtAt,
    boughtBy: item.boughtBy,
    boughtByName: item.boughtByName,
    createdBy: item.createdBy,
    createdByName: item.createdByName,
    product: item.product,
    createdAt: item.createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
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

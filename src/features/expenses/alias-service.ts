import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../../lib/db';
import { placeAliasDocId, placeAliasKey } from '../items/normalize';
import type { PlaceAlias } from './types';

function mapAlias(id: string, data: DocumentData): PlaceAlias {
  return {
    id,
    listId: typeof data.listId === 'string' ? data.listId : '',
    placeId: typeof data.placeId === 'string' ? data.placeId : '',
    receiptName: typeof data.receiptName === 'string' ? data.receiptName : '',
    normalizedReceiptName:
      typeof data.normalizedReceiptName === 'string' ? data.normalizedReceiptName : '',
    itemId: typeof data.itemId === 'string' ? data.itemId : '',
    useCount: typeof data.useCount === 'number' ? data.useCount : 0,
    lastUsedAt: (data.lastUsedAt as PlaceAlias['lastUsedAt']) ?? null,
  };
}

export function subscribeListAliases(
  listId: string,
  onChange: (aliases: PlaceAlias[]) => void,
): () => void {
  if (!listId) {
    onChange([]);
    return () => undefined;
  }

  return onSnapshot(
    query(collection(db, 'placeAliases'), where('listId', '==', listId)),
    (snapshot) => onChange(snapshot.docs.map((document) => mapAlias(document.id, document.data()))),
    () => onChange([]),
  );
}

export type PlaceAliasInput = {
  receiptName: string;
  itemId: string;
};

export async function savePlaceAlias(
  listId: string,
  placeId: string,
  input: PlaceAliasInput,
): Promise<void> {
  if (!listId || !placeId) return;
  const receiptName = input.receiptName.trim();
  if (!receiptName || !input.itemId) return;

  const normalizedReceiptName = placeAliasKey(receiptName);
  const id = placeAliasDocId(listId, placeId, normalizedReceiptName);
  await setDoc(
    doc(db, 'placeAliases', id),
    {
      listId,
      placeId,
      receiptName,
      normalizedReceiptName,
      itemId: input.itemId,
      useCount: increment(1),
      lastUsedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function deletePlaceAlias(aliasId: string): Promise<void> {
  await deleteDoc(doc(db, 'placeAliases', aliasId));
}

export async function deletePlaceAliasesForPlace(listId: string, placeId: string): Promise<void> {
  const snapshot = await getDocs(
    query(
      collection(db, 'placeAliases'),
      where('listId', '==', listId),
      where('placeId', '==', placeId),
    ),
  );
  await Promise.all(snapshot.docs.map((document) => deleteDoc(document.ref)));
}

export async function deletePlaceAliasesForItem(listId: string, itemId: string): Promise<void> {
  const snapshot = await getDocs(
    query(
      collection(db, 'placeAliases'),
      where('listId', '==', listId),
      where('itemId', '==', itemId),
    ),
  );
  await Promise.all(snapshot.docs.map((document) => deleteDoc(document.ref)));
}

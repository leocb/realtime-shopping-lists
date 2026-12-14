import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/db';
import type { Place, PlaceDraft } from './types';

function mapPlace(id: string, data: Record<string, unknown>): Place {
  return {
    id,
    listId: typeof data.listId === 'string' ? data.listId : '',
    cnpj: typeof data.cnpj === 'string' ? data.cnpj : null,
    name: typeof data.name === 'string' ? data.name : '',
    archivedAt: (data.archivedAt as Place['archivedAt']) ?? null,
    lastUsedAt: (data.lastUsedAt as Place['lastUsedAt']) ?? null,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdAt: (data.createdAt as Place['createdAt']) ?? null,
    updatedAt: (data.updatedAt as Place['updatedAt']) ?? null,
  };
}

export function subscribePlaces(listId: string, onChange: (places: Place[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'places'), where('listId', '==', listId)),
    (snapshot) => {
      const places = snapshot.docs
        .map((document) => mapPlace(document.id, document.data()))
        .sort((left, right) => left.name.localeCompare(right.name));
      onChange(places);
    },
    () => onChange([]),
  );
}

export async function fetchPlaces(listId: string): Promise<Place[]> {
  const snapshot = await getDocs(query(collection(db, 'places'), where('listId', '==', listId)));
  return snapshot.docs
    .map((document) => mapPlace(document.id, document.data()))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function createPlace(
  listId: string,
  draft: PlaceDraft,
  createdBy: string,
): Promise<string> {
  const reference = await addDoc(collection(db, 'places'), {
    listId,
    cnpj: draft.cnpj,
    name: draft.name.trim(),
    archivedAt: null,
    lastUsedAt: null,
    createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return reference.id;
}

export async function savePlaceName(placeId: string, name: string): Promise<void> {
  await updateDoc(doc(db, 'places', placeId), {
    name: name.trim(),
    updatedAt: serverTimestamp(),
  });
}

export async function savePlaceCnpj(placeId: string, cnpj: string): Promise<void> {
  await updateDoc(doc(db, 'places', placeId), {
    cnpj,
    updatedAt: serverTimestamp(),
  });
}

export async function setPlaceArchived(placeId: string, archived: boolean): Promise<void> {
  await updateDoc(doc(db, 'places', placeId), {
    archivedAt: archived ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
  });
}

export async function touchPlace(placeId: string): Promise<void> {
  await updateDoc(doc(db, 'places', placeId), {
    lastUsedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function activePlaces(places: Place[]): Place[] {
  return places.filter((place) => place.archivedAt === null);
}

export function findPlaceByCnpj(places: Place[], cnpj: string | null): Place | null {
  if (!cnpj) return null;
  return places.find((place) => place.cnpj === cnpj) ?? null;
}

export function findPlaceByName(places: Place[], name: string): Place | null {
  const normalized = name.trim().toLocaleLowerCase();
  return places.find((place) => place.name.trim().toLocaleLowerCase() === normalized) ?? null;
}

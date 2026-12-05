import {
  onSnapshot,
  query,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db } from '../../lib/db';
import { functions } from '../../lib/functions';
import type { Isle, Place, PlaceDraft } from './types';

function mapPlace(id: string, data: Record<string, unknown>): Place {
  const rawIsles = Array.isArray(data.isles) ? data.isles : [];
  const isles: Isle[] = rawIsles.map((value) => {
    const isle = value as Partial<Isle>;
    return {
      id: typeof isle.id === 'string' ? isle.id : crypto.randomUUID(),
      name: typeof isle.name === 'string' ? isle.name : '',
      emoji: typeof isle.emoji === 'string' ? isle.emoji : '🛒',
    };
  });

  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    name: typeof data.name === 'string' ? data.name : '',
    emoji: typeof data.emoji === 'string' ? data.emoji : '🛒',
    isles,
  };
}

export function subscribeOwnedPlaces(uid: string, onChange: (places: Place[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'places'), where('ownerId', '==', uid)),
    (snapshot) => {
      const places = snapshot.docs
        .map((document) => mapPlace(document.id, document.data()))
        .sort((a, b) => a.name.localeCompare(b.name));
      onChange(places);
    },
    () => onChange([]),
  );
}

export function subscribePlace(
  placeId: string,
  onChange: (place: Place | null) => void,
): () => void {
  return onSnapshot(
    doc(db, 'places', placeId),
    (snapshot) => onChange(snapshot.exists() ? mapPlace(snapshot.id, snapshot.data()) : null),
    () => onChange(null),
  );
}

export async function fetchPlace(placeId: string): Promise<Place | null> {
  const snapshot = await getDoc(doc(db, 'places', placeId));
  return snapshot.exists() ? mapPlace(snapshot.id, snapshot.data()) : null;
}

export async function createPlace(ownerId: string, draft: PlaceDraft): Promise<string> {
  const reference = doc(collection(db, 'places'));
  await setDoc(reference, {
    ownerId,
    name: draft.name.trim(),
    emoji: draft.emoji,
    isles: draft.isles,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return reference.id;
}

export async function savePlace(placeId: string, draft: PlaceDraft): Promise<void> {
  await updateDoc(doc(db, 'places', placeId), {
    name: draft.name.trim(),
    emoji: draft.emoji,
    isles: draft.isles,
    updatedAt: serverTimestamp(),
  });
}

export async function copyPlace(place: Place, ownerId: string): Promise<string> {
  return createPlace(ownerId, {
    name: place.name,
    emoji: place.emoji,
    isles: place.isles.map((isle) => ({ ...isle, id: crypto.randomUUID() })),
  });
}

export async function deletePlaceRemote(placeId: string): Promise<void> {
  await httpsCallable(functions, 'deletePlace')({ placeId });
}

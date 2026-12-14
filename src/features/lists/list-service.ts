import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db } from '../../lib/db';
import { functions } from '../../lib/functions';
import { fetchPlaces } from '../places/place-service';
import type { Isle, ListCard, ListRecord, Membership } from './types';

export function mapMembership(listId: string, data: Record<string, unknown>): Membership {
  return {
    uid: typeof data.uid === 'string' ? data.uid : '',
    listId,
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : null,
    joinedAt: (data.joinedAt as Membership['joinedAt']) ?? null,
    lastUsedAt: (data.lastUsedAt as Membership['lastUsedAt']) ?? null,
    archivedAt: (data.archivedAt as Membership['archivedAt']) ?? null,
    muted: data.muted === true,
  };
}

function mapIsles(value: unknown): Isle[] {
  if (!Array.isArray(value)) return [];
  return value.map((raw) => {
    const isle = raw as Partial<Isle>;
    return {
      id: typeof isle.id === 'string' ? isle.id : crypto.randomUUID(),
      name: typeof isle.name === 'string' ? isle.name : '',
      emoji: typeof isle.emoji === 'string' ? isle.emoji : '🛒',
    };
  });
}

export function mapList(listId: string, data: Record<string, unknown>): ListRecord {
  return {
    id: listId,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    name: typeof data.name === 'string' ? data.name : '',
    emoji: typeof data.emoji === 'string' ? data.emoji : '🛒',
    isles: mapIsles(data.isles),
    currency: typeof data.currency === 'string' ? data.currency : 'USD',
    suppressedNames: Array.isArray(data.suppressedNames)
      ? data.suppressedNames.filter((name): name is string => typeof name === 'string')
      : [],
    lastActivityAt: (data.lastActivityAt as ListRecord['lastActivityAt']) ?? null,
    createdAt: (data.createdAt as ListRecord['createdAt']) ?? null,
    updatedAt: (data.updatedAt as ListRecord['updatedAt']) ?? null,
    copiedFromListId: typeof data.copiedFromListId === 'string' ? data.copiedFromListId : undefined,
  };
}

export function subscribeMemberships(
  uid: string,
  onChange: (memberships: Membership[]) => void,
): () => void {
  return onSnapshot(
    query(collection(db, 'memberships'), where('uid', '==', uid)),
    (snapshot) =>
      onChange(
        snapshot.docs.map((document) => {
          const data = document.data();
          const listId = typeof data.listId === 'string' ? data.listId : document.id;
          return mapMembership(listId, data);
        }),
      ),
    () => onChange([]),
  );
}

export function subscribeMembership(
  uid: string,
  listId: string,
  onChange: (membership: Membership | null) => void,
): () => void {
  return onSnapshot(
    doc(db, 'memberships', `${uid}_${listId}`),
    (snapshot) => onChange(snapshot.exists() ? mapMembership(listId, snapshot.data()) : null),
    () => onChange(null),
  );
}

export function subscribeList(
  listId: string,
  onChange: (list: ListRecord | null) => void,
): () => void {
  return onSnapshot(
    doc(db, 'lists', listId),
    (snapshot) => onChange(snapshot.exists() ? mapList(listId, snapshot.data()) : null),
    () => onChange(null),
  );
}

export async function fetchListCard(uid: string, listId: string): Promise<ListCard | null> {
  const [listSnapshot, membershipSnapshot] = await Promise.all([
    getDoc(doc(db, 'lists', listId)),
    getDoc(doc(db, 'memberships', `${uid}_${listId}`)),
  ]);

  if (!listSnapshot.exists() || !membershipSnapshot.exists()) return null;

  const list = mapList(listId, listSnapshot.data());
  const membership = mapMembership(listId, membershipSnapshot.data());
  const places = await fetchPlaces(listId);

  return { list, membership, places };
}

export async function createListRemote(input: {
  name: string;
  emoji: string;
  isles: Isle[];
  currency: string;
}): Promise<string> {
  const response = await httpsCallable<typeof input, { listId: string }>(
    functions,
    'createList',
  )(input);
  return response.data.listId;
}

export async function saveListSettings(
  listId: string,
  input: { name: string; emoji: string; isles: Isle[] },
): Promise<void> {
  await updateDoc(doc(db, 'lists', listId), {
    name: input.name.trim(),
    emoji: input.emoji,
    isles: input.isles,
    updatedAt: serverTimestamp(),
  });
}

export async function setSuppressedName(
  listId: string,
  normalizedName: string,
  suppressed: boolean,
): Promise<void> {
  await updateDoc(doc(db, 'lists', listId), {
    suppressedNames: suppressed ? arrayUnion(normalizedName) : arrayRemove(normalizedName),
    updatedAt: serverTimestamp(),
  });
}

export async function duplicateListRemote(listId: string): Promise<string> {
  const response = await httpsCallable<{ listId: string }, { listId: string }>(
    functions,
    'duplicateList',
  )({ listId });
  return response.data.listId;
}

export async function clearListRemote(listId: string): Promise<number> {
  const response = await httpsCallable<{ listId: string }, { cleared: number }>(
    functions,
    'clearList',
  )({ listId });
  return response.data.cleared;
}

export async function deleteListRemote(listId: string): Promise<void> {
  await httpsCallable(functions, 'deleteList')({ listId });
}

export async function setMembershipArchived(
  uid: string,
  listId: string,
  archived: boolean,
): Promise<void> {
  await updateDoc(doc(db, 'memberships', `${uid}_${listId}`), {
    archivedAt: archived ? serverTimestamp() : null,
  });
}

export async function setMembershipMuted(
  uid: string,
  listId: string,
  muted: boolean,
): Promise<void> {
  await updateDoc(doc(db, 'memberships', `${uid}_${listId}`), { muted });
}

export async function touchMembership(uid: string, listId: string): Promise<void> {
  await updateDoc(doc(db, 'memberships', `${uid}_${listId}`), {
    lastUsedAt: serverTimestamp(),
  });
}

export function sortByLastUsed(cards: ListCard[]): ListCard[] {
  return [...cards].sort((a, b) => {
    const left = a.membership.lastUsedAt?.toMillis() ?? 0;
    const right = b.membership.lastUsedAt?.toMillis() ?? 0;
    return right - left;
  });
}

import {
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
import { fetchPlace } from '../places/place-service';
import type { ListCard, ListRecord, Membership } from './types';

export function mapMembership(listId: string, data: Record<string, unknown>): Membership {
  const role = data.role === 'owner' ? 'owner' : 'member';
  return {
    uid: typeof data.uid === 'string' ? data.uid : '',
    listId,
    role,
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : null,
    joinedAt: (data.joinedAt as Membership['joinedAt']) ?? null,
    lastUsedAt: (data.lastUsedAt as Membership['lastUsedAt']) ?? null,
    archivedAt: (data.archivedAt as Membership['archivedAt']) ?? null,
    muted: data.muted === true,
  };
}

function mapList(listId: string, data: Record<string, unknown>): ListRecord {
  return {
    id: listId,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    name: typeof data.name === 'string' ? data.name : '',
    placeId: typeof data.placeId === 'string' ? data.placeId : '',
    currency: typeof data.currency === 'string' ? data.currency : 'USD',
    lastActivityAt: (data.lastActivityAt as ListRecord['lastActivityAt']) ?? null,
    createdAt: (data.createdAt as ListRecord['createdAt']) ?? null,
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
  const place = list.placeId ? await fetchPlace(list.placeId) : null;

  return { list, membership, place };
}

export async function createListRemote(input: {
  name: string;
  placeId: string;
  currency: string;
}): Promise<string> {
  const response = await httpsCallable<typeof input, { listId: string }>(
    functions,
    'createList',
  )(input);
  return response.data.listId;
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

export async function deleteListRemote(
  listId: string,
): Promise<{ unusedPlace?: { id: string; name: string; ownerId: string } | undefined }> {
  const response = await httpsCallable<
    { listId: string },
    { deleted: boolean; unusedPlace?: { id: string; name: string; ownerId: string } }
  >(
    functions,
    'deleteList',
  )({ listId });
  return { unusedPlace: response.data.unusedPlace };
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

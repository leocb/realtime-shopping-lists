import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db } from '../../lib/db';
import { functions } from '../../lib/functions';
import { mapMembership } from '../lists/list-service';
import type { Membership } from '../lists/types';

export type Invite = {
  token: string;
  expiresAt: number;
};

export type InvitePreview = {
  expired: boolean;
  listId?: string;
  listName?: string;
  memberCount?: number;
};

export function subscribeMembers(
  listId: string,
  onChange: (members: Membership[]) => void,
): () => void {
  return onSnapshot(
    query(collection(db, 'memberships'), where('listId', '==', listId)),
    (snapshot) => onChange(snapshot.docs.map((document) => mapMembership(listId, document.data()))),
    () => onChange([]),
  );
}

export async function createInviteRemote(listId: string): Promise<Invite> {
  const response = await httpsCallable<{ listId: string }, Invite>(
    functions,
    'createInvite',
  )({
    listId,
  });
  return response.data;
}

export async function getActiveInviteRemote(listId: string): Promise<Invite | null> {
  const response = await httpsCallable<{ listId: string }, { invite: Invite | null }>(
    functions,
    'getActiveInvite',
  )({ listId });
  return response.data.invite;
}

export async function revokeInviteRemote(listId: string): Promise<void> {
  await httpsCallable(functions, 'revokeInvite')({ listId });
}

export async function describeInviteRemote(token: string): Promise<InvitePreview> {
  const response = await httpsCallable<{ token: string }, InvitePreview>(
    functions,
    'describeInvite',
  )({ token });
  return response.data;
}

export async function joinListRemote(token: string): Promise<string> {
  const response = await httpsCallable<{ token: string }, { listId: string }>(
    functions,
    'joinList',
  )({ token });
  return response.data.listId;
}

export async function leaveListRemote(
  listId: string,
): Promise<{ left: boolean; listDeleted: boolean }> {
  const response = await httpsCallable<{ listId: string }, { left: boolean; listDeleted: boolean }>(
    functions,
    'leaveList',
  )({ listId });
  return response.data;
}

export async function removeMemberRemote(listId: string, memberUid: string): Promise<void> {
  await httpsCallable(functions, 'removeMember')({ listId, memberUid });
}

import type { Timestamp } from 'firebase/firestore';
import type { Place } from '../places/types';

export type MembershipRole = 'owner' | 'member';

export type Membership = {
  uid: string;
  listId: string;
  role: MembershipRole;
  displayName: string;
  photoUrl: string | null;
  joinedAt: Timestamp | null;
  lastUsedAt: Timestamp | null;
  archivedAt: Timestamp | null;
  muted: boolean;
};

export type ListRecord = {
  id: string;
  ownerId: string;
  name: string;
  placeId: string;
  currency: string;
  lastActivityAt: Timestamp | null;
  createdAt: Timestamp | null;
  copiedFromListId?: string | undefined;
};

export type ListCard = {
  list: ListRecord;
  membership: Membership;
  place: Place | null;
};

export type UnusedPlace = {
  id: string;
  name: string;
  ownerId: string;
};

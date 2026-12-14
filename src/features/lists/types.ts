import type { Timestamp } from 'firebase/firestore';
import type { Place } from '../places/types';

export type Isle = {
  id: string;
  name: string;
  emoji: string;
};

export type Membership = {
  uid: string;
  listId: string;
  displayName: string;
  photoUrl: string | null;
  joinedAt: Timestamp | null;
  lastUsedAt: Timestamp | null;
  archivedAt: Timestamp | null;
  muted: boolean;
};

export type ListRecord = {
  id: string;
  createdBy: string;
  name: string;
  emoji: string;
  isles: Isle[];
  currency: string;
  suppressedNames: string[];
  lastActivityAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  copiedFromListId?: string | undefined;
};

export type ListCard = {
  list: ListRecord;
  membership: Membership;
  places: Place[];
};

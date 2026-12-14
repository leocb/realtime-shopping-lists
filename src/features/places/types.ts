import type { Timestamp } from 'firebase/firestore';

export type Place = {
  id: string;
  listId: string;
  cnpj: string | null;
  name: string;
  archivedAt: Timestamp | null;
  lastUsedAt: Timestamp | null;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

export type PlaceDraft = {
  cnpj: string | null;
  name: string;
};

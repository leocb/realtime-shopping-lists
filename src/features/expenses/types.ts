import type { Timestamp } from 'firebase/firestore';

export type ReceiptSource = 'ai' | 'nfce' | 'manual';

export type ReceiptLine = {
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
  brand?: string | null;
  barcode?: string | null;
};

export type ReceiptExtraction = {
  currency: string;
  total: number;
  tax: number;
  tip: number;
  lines: ReceiptLine[];
  photosDeleted: boolean;
  source: ReceiptSource;
  placeCnpj?: string | null;
  placeName?: string | null;
};

export type NfceFailureReason = 'invalid_url' | 'unreachable' | 'unreadable' | 'unconfigured';

export type NfceReadResult =
  { ok: true; extraction: ReceiptExtraction } | { ok: false; reason: NfceFailureReason };

export type ExpenseLine = ReceiptLine & {
  itemId: string | null;
  isleId: string | null;
  isleName?: string | null;
  isleEmoji?: string | null;
  matched: boolean;
  sourceName?: string;
};

export type ExpenseReport = {
  id: string;
  listId: string;
  sessionStart: Timestamp | null;
  sessionEnd: Timestamp | null;
  currency: string;
  receiptTotal: number;
  lineSum: number;
  tax: number;
  tip: number;
  mismatch: boolean;
  lines: ExpenseLine[];
  photosDeleted: boolean;
  source: ReceiptSource;
  placeId: string | null;
  placeName: string | null;
  placeCnpj: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

export type SaveReportPayload = {
  listId: string;
  sessionStart: number;
  sessionEnd: number;
  currency: string;
  receiptTotal: number;
  tax: number;
  tip: number;
  mismatch: boolean;
  photosDeleted: boolean;
  source: ReceiptSource;
  placeId: string | null;
  placeName: string | null;
  placeCnpj: string | null;
  lines: ExpenseLine[];
};

export type PlaceAlias = {
  id: string;
  listId: string;
  placeId: string;
  receiptName: string;
  normalizedReceiptName: string;
  itemId: string;
  useCount: number;
  lastUsedAt: Timestamp | null;
};

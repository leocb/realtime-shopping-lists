import type { Timestamp } from 'firebase/firestore';

export type ReceiptLine = {
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
};

export type ReceiptExtraction = {
  currency: string;
  total: number;
  tax: number;
  tip: number;
  lines: ReceiptLine[];
  photosDeleted: boolean;
};

export type ExpenseLine = ReceiptLine & {
  itemId: string | null;
  isleId: string | null;
  matched: boolean;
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
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp | null;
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
  lines: ExpenseLine[];
};

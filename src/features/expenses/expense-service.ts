import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { db } from '../../lib/db';
import { functions } from '../../lib/functions';
import { resizeImageToJpeg } from '../../lib/image';
import { storage } from '../../lib/storage';
import type { ExpenseReport, ReceiptExtraction, SaveReportPayload } from './types';

function mapReport(id: string, data: DocumentData): ExpenseReport {
  return {
    id,
    listId: typeof data.listId === 'string' ? data.listId : '',
    sessionStart: (data.sessionStart as ExpenseReport['sessionStart']) ?? null,
    sessionEnd: (data.sessionEnd as ExpenseReport['sessionEnd']) ?? null,
    currency: typeof data.currency === 'string' ? data.currency : 'USD',
    receiptTotal: typeof data.receiptTotal === 'number' ? data.receiptTotal : 0,
    lineSum: typeof data.lineSum === 'number' ? data.lineSum : 0,
    tax: typeof data.tax === 'number' ? data.tax : 0,
    tip: typeof data.tip === 'number' ? data.tip : 0,
    mismatch: data.mismatch === true,
    lines: Array.isArray(data.lines)
      ? data.lines.map((line: Record<string, unknown>) => ({
          name: typeof line.name === 'string' ? line.name : '',
          quantity: typeof line.quantity === 'number' ? line.quantity : 1,
          unit: typeof line.unit === 'string' ? line.unit : 'unit',
          unitPrice: typeof line.unitPrice === 'number' ? line.unitPrice : 0,
          lineTotal: typeof line.lineTotal === 'number' ? line.lineTotal : 0,
          itemId: typeof line.itemId === 'string' ? line.itemId : null,
          isleId: typeof line.isleId === 'string' ? line.isleId : null,
          matched: line.matched === true,
        }))
      : [],
    photosDeleted: data.photosDeleted !== false,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdByName: typeof data.createdByName === 'string' ? data.createdByName : '',
    createdAt: (data.createdAt as ExpenseReport['createdAt']) ?? null,
  };
}

export async function uploadReceiptPhoto(listId: string, uid: string, file: File): Promise<string> {
  const blob = await resizeImageToJpeg(file, 1600, 0.8);
  const path = `receipts/${listId}/${uid}/${crypto.randomUUID()}.jpg`;
  const objectRef = ref(storage, path);
  await uploadBytes(objectRef, blob, { contentType: 'image/jpeg' });
  return path;
}

export async function analyzeSessionRemote(
  listId: string,
  paths: string[],
  keepPhotos: boolean,
): Promise<ReceiptExtraction> {
  const response = await httpsCallable<
    { listId: string; paths: string[]; keepPhotos: boolean },
    ReceiptExtraction
  >(
    functions,
    'priceSession',
  )({ listId, paths, keepPhotos });
  return response.data;
}

export async function saveReportRemote(payload: SaveReportPayload): Promise<string> {
  const response = await httpsCallable<SaveReportPayload, { reportId: string }>(
    functions,
    'saveExpenseReport',
  )(payload);
  return response.data.reportId;
}

export function subscribeReports(
  listId: string,
  onChange: (reports: ExpenseReport[]) => void,
): () => void {
  return onSnapshot(
    query(collection(db, 'reports'), where('listId', '==', listId), orderBy('createdAt', 'desc')),
    (snapshot) =>
      onChange(snapshot.docs.map((document) => mapReport(document.id, document.data()))),
    () => onChange([]),
  );
}

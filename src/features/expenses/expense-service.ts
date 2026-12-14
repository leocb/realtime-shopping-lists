import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db } from '../../lib/db';
import { functions } from '../../lib/functions';
import { mapNfcePayload, type NfceApiPayload } from './nfce-api';
import type { ExpenseReport, NfceReadResult, SaveReportPayload } from './types';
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
          ...(typeof line.sourceName === 'string' ? { sourceName: line.sourceName } : {}),
          quantity: typeof line.quantity === 'number' ? line.quantity : 1,
          unit: typeof line.unit === 'string' ? line.unit : 'unit',
          unitPrice: typeof line.unitPrice === 'number' ? line.unitPrice : 0,
          lineTotal: typeof line.lineTotal === 'number' ? line.lineTotal : 0,
          itemId: typeof line.itemId === 'string' ? line.itemId : null,
          isleId: typeof line.isleId === 'string' ? line.isleId : null,
          isleName: typeof line.isleName === 'string' ? line.isleName : null,
          isleEmoji: typeof line.isleEmoji === 'string' ? line.isleEmoji : null,
          matched: line.matched === true,
          brand: typeof line.brand === 'string' ? line.brand : null,
          barcode: typeof line.barcode === 'string' ? line.barcode : null,
        }))
      : [],
    photosDeleted: data.photosDeleted !== false,
    source: data.source === 'nfce' ? 'nfce' : data.source === 'manual' ? 'manual' : 'ai',
    placeId: typeof data.placeId === 'string' ? data.placeId : null,
    placeName: typeof data.placeName === 'string' ? data.placeName : null,
    placeCnpj: typeof data.placeCnpj === 'string' ? data.placeCnpj : null,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdByName: typeof data.createdByName === 'string' ? data.createdByName : '',
    createdAt: (data.createdAt as ExpenseReport['createdAt']) ?? null,
    updatedAt: (data.updatedAt as ExpenseReport['updatedAt']) ?? null,
  };
}

function normalizeNfceInput(value: string): string | null {
  const trimmed = value.trim();
  if (/^\d{44}$/.test(trimmed)) {
    return `https://www.nfce.fazenda.sp.gov.br/qrcode?p=${trimmed}|3|1`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!/(^|\.)nfce\.fazenda\.sp\.gov\.br$/i.test(parsed.hostname)) return null;
    return trimmed;
  } catch {
    return null;
  }
}

export async function readNfceRemote(url: string): Promise<NfceReadResult> {
  const base = (import.meta.env.VITE_NFCE_API_URL as string | undefined)
    ?.trim()
    .replace(/\/+$/, '');
  if (!base) return { ok: false, reason: 'unconfigured' };

  const target = normalizeNfceInput(url);
  if (!target) return { ok: false, reason: 'invalid_url' };

  try {
    const response = await fetch(`${base}/process-nfce`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ link_nfce: target, tipo: 'Supermercado' }),
    });

    if (!response.ok) {
      return { ok: false, reason: response.status >= 500 ? 'unreachable' : 'unreadable' };
    }

    const payload = (await response.json()) as NfceApiPayload;
    const extraction = mapNfcePayload(payload);
    return extraction ? { ok: true, extraction } : { ok: false, reason: 'unreadable' };
  } catch {
    return { ok: false, reason: 'unreachable' };
  }
}

export async function saveReportRemote(payload: SaveReportPayload): Promise<string> {
  const response = await httpsCallable<SaveReportPayload, { reportId: string }>(
    functions,
    'saveExpenseReport',
  )(payload);
  return response.data.reportId;
}

export type UpdateReportPayload = SaveReportPayload & { reportId: string };

export async function updateReportRemote(payload: UpdateReportPayload): Promise<string> {
  const response = await httpsCallable<UpdateReportPayload, { reportId: string }>(
    functions,
    'updateExpenseReport',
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

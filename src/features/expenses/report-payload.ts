import type { Isle } from '../lists/types';
import { groupReceiptLines } from './group-lines';
import { linesTotal } from './matching';
import type { ReviewLine } from './reconcile';
import type { ReceiptExtraction, SaveReportPayload } from './types';

export type ReportPlace = {
  id: string;
  name: string;
  cnpj: string | null;
};

export type ReportPayloadInput = {
  listId: string;
  fallbackCurrency: string;
  extraction: ReceiptExtraction | null;
  lines: ReviewLine[];
  isles: Isle[];
  place: ReportPlace | null;
  sessionStart: number;
  sessionEnd: number;
};

export function buildReportPayload(input: ReportPayloadInput): SaveReportPayload {
  const lines = groupReceiptLines(input.lines);
  const lineSum = linesTotal(lines);
  const receiptTotal = input.extraction?.total ?? 0;
  const isleById = new Map(input.isles.map((isle) => [isle.id, isle]));

  return {
    listId: input.listId,
    sessionStart: input.sessionStart,
    sessionEnd: input.sessionEnd,
    currency: input.extraction?.currency || input.fallbackCurrency,
    receiptTotal,
    tax: input.extraction?.tax ?? 0,
    tip: input.extraction?.tip ?? 0,
    mismatch:
      receiptTotal > 0 && Math.abs(receiptTotal - lineSum) / Math.max(receiptTotal, 1) > 0.02,
    photosDeleted: input.extraction?.photosDeleted ?? true,
    source: input.extraction?.source ?? 'nfce',
    placeId: input.place?.id ?? null,
    placeName: input.place?.name ?? null,
    placeCnpj: input.place?.cnpj ?? null,
    lines: lines.map((line) => {
      const isle = line.isleId ? isleById.get(line.isleId) : null;
      return {
        name: line.name,
        sourceName: line.sourceName,
        quantity: line.quantity,
        unit: line.unit,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        itemId: line.itemId,
        isleId: line.isleId,
        isleName: isle?.name ?? null,
        isleEmoji: isle?.emoji ?? null,
        matched: line.matched,
        brand: line.brand ?? null,
        barcode: line.barcode ?? null,
      };
    }),
  };
}

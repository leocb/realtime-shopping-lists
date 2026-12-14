import { normalizeName } from '../items/normalize';
import { groupReceiptLines } from './group-lines';
import type { ExpenseReport } from './types';

export type PricePoint = {
  reportId: string;
  lineIndex: number;
  sessionStart: number;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
  currency: string;
};

export type ItemPriceHistory = {
  key: string;
  name: string;
  points: PricePoint[];
};

/**
 * Identifiers can change between receipts (a line can be unmatched and later
 * gain an item id), so the fallback is the normalized printed name.
 */
export function priceHistoryKey(itemId: string | null, name: string): string {
  return itemId ?? `name:${normalizeName(name)}`;
}

export function buildPriceHistory(reports: ExpenseReport[]): Map<string, ItemPriceHistory> {
  const history = new Map<string, ItemPriceHistory>();

  for (const report of reports) {
    const sessionStart = report.sessionStart?.toMillis() ?? 0;
    groupReceiptLines(report.lines).forEach((line, lineIndex) => {
      if (line.unitPrice <= 0 || line.lineTotal < 0) return;
      const key = priceHistoryKey(line.itemId, line.name);
      const point: PricePoint = {
        reportId: report.id,
        lineIndex,
        sessionStart,
        name: line.name,
        quantity: line.quantity,
        unit: line.unit,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        currency: report.currency,
      };
      const entry = history.get(key) ?? { key, name: line.name, points: [] };
      entry.points.push(point);
      history.set(key, entry);
    });
  }

  for (const entry of history.values()) {
    entry.points.sort(
      (left, right) =>
        right.sessionStart - left.sessionStart || right.reportId.localeCompare(left.reportId),
    );
    entry.name = entry.points[0]?.name ?? entry.name;
  }

  return history;
}

export function previousPrice(
  history: ItemPriceHistory | undefined,
  point: PricePoint,
): PricePoint | null {
  if (!history) return null;
  const index = history.points.findIndex(
    (candidate) => candidate.reportId === point.reportId && candidate.lineIndex === point.lineIndex,
  );
  if (index < 0) return null;

  for (let position = index + 1; position < history.points.length; position += 1) {
    const candidate = history.points[position];
    if (candidate && candidate.reportId !== point.reportId) return candidate;
  }
  return null;
}

export type PriceDelta = {
  amount: number;
  ratio: number;
};

export function priceDelta(current: number, previous: number): PriceDelta | null {
  if (previous <= 0) return null;
  const amount = Math.round((current - previous) * 100) / 100;
  return { amount, ratio: amount / previous };
}

import { unitFromReceipt } from '../items/quantity';
import type { Item, ProductInfo, Quantity } from '../items/types';
import type { ExpenseReport, ReceiptExtraction, ReceiptLine } from './types';

export type ManualLineDraft = {
  name: string;
  quantity: Quantity;
  lineTotal: number;
  brand: string | null;
  product: ProductInfo | null;
  isleId: string | null;
};

export type ManualLine = ReceiptLine & {
  isleId: string | null;
  product: ProductInfo | null;
};

const round = (value: number): number => Math.round(value * 100) / 100;

export function manualReceiptLine(draft: ManualLineDraft): ManualLine {
  const quantity = Math.max(0.001, draft.quantity.value);
  const lineTotal = Math.max(0, round(draft.lineTotal));
  return {
    name: draft.name.trim(),
    quantity,
    unit: unitFromReceipt(draft.quantity.unit, 'unit'),
    unitPrice: quantity > 0 ? lineTotal / quantity : 0,
    lineTotal,
    brand: draft.brand?.trim() || draft.product?.brand || null,
    barcode: draft.product?.barcode ?? null,
    isleId: draft.isleId,
    product: draft.product,
  };
}

function lastUnitPrice(reports: ExpenseReport[], itemId: string): number | null {
  const ordered = [...reports].sort(
    (left, right) => (right.sessionStart?.toMillis() ?? 0) - (left.sessionStart?.toMillis() ?? 0),
  );
  for (const report of ordered) {
    const line = report.lines.find(
      (candidate) => candidate.itemId === itemId && candidate.unitPrice > 0,
    );
    if (line) return line.unitPrice;
  }
  return null;
}

export function manualSessionLines(items: Item[], reports: ExpenseReport[]): ManualLine[] {
  return items
    .filter((item) => item.status === 'bought')
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((item) => {
      const unitPrice = lastUnitPrice(reports, item.id) ?? 0;
      const lineTotal = round(unitPrice * item.quantity.value);
      return {
        name: item.name,
        quantity: item.quantity.value,
        unit: item.quantity.unit,
        unitPrice,
        lineTotal,
        brand: item.brand ?? item.product?.brand ?? null,
        barcode: item.product?.barcode ?? null,
        isleId: item.isleId,
        product: item.product,
      };
    });
}

export function manualExtraction(lines: ReceiptLine[], currency: string): ReceiptExtraction {
  return {
    currency,
    total: round(lines.reduce((sum, line) => sum + line.lineTotal, 0)),
    tax: 0,
    tip: 0,
    lines,
    photosDeleted: true,
    source: 'manual',
  };
}

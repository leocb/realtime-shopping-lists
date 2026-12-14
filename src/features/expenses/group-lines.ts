import { unitFromReceipt } from '../items/quantity';
import { normalizeName } from '../items/normalize';

type GroupableLine = {
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
};

/**
 * Receipts often print the same item on more than one row. The report and the
 * review show one line per item so quantity and total match what was paid.
 */
export function groupReceiptLines<T extends GroupableLine>(lines: T[]): T[] {
  const groups = new Map<string, T>();

  for (const line of lines) {
    const key = `${normalizeName(line.name)}|${unitFromReceipt(line.unit, 'unit')}`;
    const current = groups.get(key);

    if (!current) {
      groups.set(key, { ...line });
      continue;
    }

    const quantity = Math.round((current.quantity + line.quantity) * 1000) / 1000;
    const lineTotal = Math.round((current.lineTotal + line.lineTotal) * 100) / 100;

    groups.set(key, {
      ...current,
      quantity,
      lineTotal,
      unitPrice: quantity > 0 ? lineTotal / quantity : current.unitPrice,
    });
  }

  return [...groups.values()];
}

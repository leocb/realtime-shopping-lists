import { unitFromReceipt } from '../items/quantity';
import type { ExpenseLine } from './types';

export type UnitPriceDisplay = {
  price: number;
  unit: string;
};

/**
 * Unit price is only useful when it differs from the line total. Weight and
 * volume are always normalized to kg and L so receipts printed in g/ml remain
 * comparable.
 */
export function unitPriceDisplay(line: ExpenseLine): UnitPriceDisplay | null {
  if (line.lineTotal <= 0) return null;
  const unit = unitFromReceipt(line.unit, 'unit');

  if (unit === 'g') return { price: line.unitPrice * 1000, unit: 'kg' };
  if (unit === 'ml') return { price: line.unitPrice * 1000, unit: 'l' };
  if (unit === 'kg' || unit === 'l') return { price: line.unitPrice, unit };

  return line.quantity > 1 ? { price: line.unitPrice, unit } : null;
}

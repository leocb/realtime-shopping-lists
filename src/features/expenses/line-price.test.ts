import { describe, expect, it } from 'vitest';
import type { ExpenseLine } from './types';
import { unitPriceDisplay } from './line-price';

function line(overrides: Partial<ExpenseLine> = {}): ExpenseLine {
  return {
    name: 'Milk',
    quantity: 2,
    unit: 'unit',
    unitPrice: 5,
    lineTotal: 10,
    itemId: 'milk',
    isleId: 'dairy',
    matched: true,
    ...overrides,
  };
}

describe('unitPriceDisplay', () => {
  it('shows the unit price when more than one unit was bought', () => {
    expect(unitPriceDisplay(line())).toEqual({ price: 5, unit: 'unit' });
  });

  it('hides the unit price for a single unit', () => {
    expect(unitPriceDisplay(line({ quantity: 1, lineTotal: 5 }))).toBeNull();
  });

  it('normalizes grams and milliliters to kg and L', () => {
    expect(unitPriceDisplay(line({ unit: 'g', unitPrice: 0.02, lineTotal: 10 }))).toEqual({
      price: 20,
      unit: 'kg',
    });
    expect(unitPriceDisplay(line({ unit: 'ml', unitPrice: 0.005, lineTotal: 5 }))).toEqual({
      price: 5,
      unit: 'l',
    });
  });

  it('always shows the unit price for kg and L', () => {
    expect(
      unitPriceDisplay(line({ unit: 'kg', quantity: 1, unitPrice: 39.9, lineTotal: 39.9 })),
    ).toEqual({
      price: 39.9,
      unit: 'kg',
    });
  });

  it('never shows a unit price for a discount', () => {
    expect(unitPriceDisplay(line({ lineTotal: -5, unitPrice: -5 }))).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { groupReceiptLines } from './group-lines';

type Line = {
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
  brand: string | null;
};

function line(overrides: Partial<Line> = {}): Line {
  return {
    name: 'CARNE MOIDA PATINHO',
    quantity: 1,
    unit: 'un',
    unitPrice: 10,
    lineTotal: 10,
    brand: null,
    ...overrides,
  };
}

describe('groupReceiptLines', () => {
  it('sums repeated receipt rows and recomputes the unit price', () => {
    const grouped = groupReceiptLines([
      line({ quantity: 1, lineTotal: 10 }),
      line({ quantity: 2, lineTotal: 18 }),
    ]);

    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toMatchObject({ quantity: 3, lineTotal: 28, unitPrice: 28 / 3 });
  });

  it('keeps rows with different units apart even when the name repeats', () => {
    const grouped = groupReceiptLines([
      line({ unit: 'un', quantity: 1, lineTotal: 10 }),
      line({ unit: 'kg', quantity: 1.5, lineTotal: 15 }),
    ]);

    expect(grouped).toHaveLength(2);
  });

  it('matches normalized names and unit aliases', () => {
    const grouped = groupReceiptLines([
      line({ name: '  Carne   Moída  ', unit: 'UN' }),
      line({ name: 'CARNE MOIDA', unit: 'unit' }),
    ]);

    expect(grouped).toHaveLength(1);
    expect(grouped[0]?.quantity).toBe(2);
    expect(grouped[0]?.lineTotal).toBe(20);
  });

  it('groups negative discount rows without losing the sign', () => {
    const grouped = groupReceiptLines([
      line({ name: 'Desconto', quantity: 1, unitPrice: -5, lineTotal: -5 }),
      line({ name: 'Desconto', quantity: 1, unitPrice: -3, lineTotal: -3 }),
    ]);

    expect(grouped).toHaveLength(1);
    expect(grouped[0]?.lineTotal).toBe(-8);
  });
});

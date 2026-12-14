import { describe, expect, it } from 'vitest';
import type { Item } from '../items/types';
import type { ExpenseReport, ReceiptLine } from './types';
import { manualExtraction, manualReceiptLine, manualSessionLines } from './manual';

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 'milk',
    listId: 'list',
    isleId: 'dairy',
    name: 'Milk',
    normalizedName: 'milk',
    brand: 'Dairy Co',
    quantity: { value: 2, unit: 'l' },
    status: 'bought',
    boughtAt: null,
    boughtBy: 'u',
    boughtByName: 'Ana',
    createdBy: 'u',
    createdByName: 'Ana',
    product: null,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

function report(id: string, day: number, unitPrice: number): ExpenseReport {
  const date = new Date(2026, 11, day, 12, 0);
  return {
    id,
    listId: 'list',
    sessionStart: {
      toDate: () => date,
      toMillis: () => date.getTime(),
    } as ExpenseReport['sessionStart'],
    sessionEnd: null,
    currency: 'BRL',
    receiptTotal: 0,
    lineSum: 0,
    tax: 0,
    tip: 0,
    mismatch: false,
    lines: [
      {
        name: 'Milk',
        quantity: 2,
        unit: 'l',
        unitPrice,
        lineTotal: unitPrice * 2,
        itemId: 'milk',
        isleId: 'dairy',
        matched: true,
      },
    ],
    photosDeleted: true,
    source: 'manual',
    placeId: null,
    placeName: null,
    placeCnpj: null,
    createdBy: 'u',
    createdByName: 'Ana',
    createdAt: null,
    updatedAt: null,
  };
}

describe('manualReceiptLine', () => {
  it('derives the unit price from quantity and total', () => {
    const line = manualReceiptLine({
      name: 'Milk',
      quantity: { value: 2, unit: 'l' },
      lineTotal: 10,
      brand: 'Dairy Co',
      product: null,
      isleId: 'dairy',
    });

    expect(line).toMatchObject({
      name: 'Milk',
      quantity: 2,
      unit: 'l',
      lineTotal: 10,
      unitPrice: 5,
      brand: 'Dairy Co',
      isleId: 'dairy',
      product: null,
    });
  });

  it('uses the product barcode and brand when available', () => {
    const line = manualReceiptLine({
      name: 'Coke',
      quantity: { value: 1, unit: 'unit' },
      lineTotal: 5,
      brand: null,
      isleId: null,
      product: {
        barcode: '7894900010015',
        name: 'Coke',
        brand: 'Coca-Cola',
        imageUrl: null,
        nutriScore: null,
        novaGroup: null,
        allergens: [],
        ingredients: null,
        quantityLabel: null,
        nutrition: null,
      },
    });

    expect(line.barcode).toBe('7894900010015');
    expect(line.brand).toBe('Coca-Cola');
  });
});

describe('manualSessionLines', () => {
  it('prefills bought session items with the last known price', () => {
    const lines = manualSessionLines(
      [item(), item({ id: 'bread', name: 'Bread', quantity: { value: 1, unit: 'unit' } })],
      [report('r1', 10, 5), report('r2', 11, 6)],
    );

    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatchObject({
      name: 'Milk',
      quantity: 2,
      unit: 'l',
      unitPrice: 6,
      lineTotal: 12,
      isleId: 'dairy',
    });
    expect(lines[0]).toMatchObject({ name: 'Bread', unitPrice: 0, lineTotal: 0 });
  });

  it('ignores active items', () => {
    expect(manualSessionLines([item({ status: 'active' })], [])).toEqual([]);
  });
});

describe('manualExtraction', () => {
  it('sums the lines and marks the report as manual', () => {
    const lines: ReceiptLine[] = [
      { name: 'Milk', quantity: 2, unit: 'l', unitPrice: 5, lineTotal: 10 },
      { name: 'Bread', quantity: 1, unit: 'unit', unitPrice: 4, lineTotal: 4 },
    ];
    const extraction = manualExtraction(lines, 'BRL');

    expect(extraction).toMatchObject({ source: 'manual', currency: 'BRL', total: 14 });
    expect(extraction.lines).toBe(lines);
  });
});

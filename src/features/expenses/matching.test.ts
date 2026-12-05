import { describe, expect, it } from 'vitest';
import type { Item } from '../items/types';
import { linesTotal, matchReceiptLines, totalsByIsle } from './matching';

function item(id: string, name: string, isleId: string | null): Item {
  return {
    id,
    listId: 'list',
    isleId,
    name,
    normalizedName: name.toLowerCase(),
    quantity: { value: 1, unit: 'unit' },
    status: 'bought',
    boughtAt: null,
    boughtBy: 'uid',
    boughtByName: 'Ana',
    createdBy: 'uid',
    createdByName: 'Ana',
    createdByPhotoUrl: null,
    product: null,
    createdAt: null,
    updatedAt: null,
  };
}

describe('matchReceiptLines', () => {
  it('matches receipt names to purchases and keeps unmatched lines', () => {
    const lines = [
      { name: 'Milk 1L', quantity: 1, unit: 'unit', unitPrice: 5, lineTotal: 5 },
      { name: 'Mystery thing', quantity: 1, unit: 'unit', unitPrice: 2, lineTotal: 2 },
    ];
    const result = matchReceiptLines(lines, [
      item('milk', 'Milk', 'dairy'),
      item('bread', 'Bread', 'bakery'),
    ]);

    expect(result[0]?.itemId).toBe('milk');
    expect(result[0]?.isleId).toBe('dairy');
    expect(result[0]?.matched).toBe(true);
    expect(result[1]?.matched).toBe(false);
  });
});

describe('totals', () => {
  it('sums lines and groups by isle', () => {
    const lines = [
      {
        name: 'Milk',
        quantity: 1,
        unit: 'unit',
        unitPrice: 5,
        lineTotal: 5,
        itemId: 'milk',
        isleId: 'dairy',
        matched: true,
      },
      {
        name: 'Bread',
        quantity: 1,
        unit: 'unit',
        unitPrice: 3,
        lineTotal: 3,
        itemId: 'bread',
        isleId: 'bakery',
        matched: true,
      },
      {
        name: 'Unknown',
        quantity: 1,
        unit: 'unit',
        unitPrice: 2,
        lineTotal: 2,
        itemId: null,
        isleId: null,
        matched: false,
      },
    ];

    expect(linesTotal(lines)).toBe(10);
    expect(
      totalsByIsle(
        lines,
        [
          { id: 'dairy', name: 'Dairy', emoji: '🥛' },
          { id: 'bakery', name: 'Bakery', emoji: '🍞' },
        ],
        'Unsorted',
      ),
    ).toEqual([
      { id: 'dairy', name: 'Dairy', emoji: '🥛', total: 5 },
      { id: 'bakery', name: 'Bakery', emoji: '🍞', total: 3 },
      { id: 'unsorted', name: 'Unsorted', emoji: '🛒', total: 2 },
    ]);
  });
});

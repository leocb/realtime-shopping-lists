import { describe, expect, it } from 'vitest';
import type { ExpenseLine, ExpenseReport } from './types';
import { buildPriceHistory, previousPrice, priceDelta, priceHistoryKey } from './price-history';

function line(name: string, unitPrice: number, itemId: string | null = null): ExpenseLine {
  return {
    name,
    quantity: 1,
    unit: 'unit',
    unitPrice,
    lineTotal: unitPrice,
    itemId,
    isleId: null,
    matched: itemId !== null,
  };
}

function report(id: string, day: number, lines: ExpenseLine[]): ExpenseReport {
  const date = new Date(2026, 0, day, 10, 0);
  return {
    id,
    listId: 'list',
    sessionStart: {
      toMillis: () => date.getTime(),
      toDate: () => date,
    } as ExpenseReport['sessionStart'],
    sessionEnd: null,
    currency: 'BRL',
    receiptTotal: 0,
    lineSum: 0,
    tax: 0,
    tip: 0,
    mismatch: false,
    lines,
    photosDeleted: true,
    source: 'nfce',
    placeId: null,
    placeName: null,
    placeCnpj: null,
    createdBy: 'u',
    createdByName: 'Ana',
    createdAt: null,
    updatedAt: null,
  };
}

describe('buildPriceHistory', () => {
  it('groups prices per item with the newest purchase first', () => {
    const history = buildPriceHistory([
      report('r2', 20, [line('Milk', 6, 'milk')]),
      report('r1', 10, [line('Milk', 5, 'milk')]),
    ]);

    const entry = history.get('milk');
    expect(entry?.name).toBe('Milk');
    expect(entry?.points.map((point) => point.unitPrice)).toEqual([6, 5]);
  });

  it('falls back to the normalized name when the line has no item id', () => {
    const history = buildPriceHistory([report('r1', 10, [line('  MILK  ', 5)])]);

    expect(history.get(priceHistoryKey(null, 'milk'))?.points).toHaveLength(1);
  });

  it('ignores discount lines and lines without a positive unit price', () => {
    const history = buildPriceHistory([
      report('r1', 10, [line('Discount', -5), line('Zero', 0), line('Rice', 4)]),
    ]);

    expect([...history.keys()]).toHaveLength(1);
    expect(history.has(priceHistoryKey(null, 'Rice'))).toBe(true);
  });
});

describe('previousPrice', () => {
  it('returns the purchase before the current point', () => {
    const history = buildPriceHistory([
      report('r3', 25, [line('Milk', 7, 'milk')]),
      report('r2', 20, [line('Milk', 6, 'milk')]),
      report('r1', 10, [line('Milk', 5, 'milk')]),
    ]);
    const entry = history.get('milk');
    const current = entry?.points[0];

    expect(current).toBeDefined();
    expect(previousPrice(entry, current!)?.unitPrice).toBe(6);
  });

  it('returns null for the oldest purchase', () => {
    const history = buildPriceHistory([
      report('r2', 20, [line('Milk', 6, 'milk')]),
      report('r1', 10, [line('Milk', 5, 'milk')]),
    ]);
    const entry = history.get('milk');
    const oldest = entry?.points[1];

    expect(previousPrice(entry, oldest!)).toBeNull();
  });

  it('merges repeated lines from the same receipt into one price point', () => {
    const history = buildPriceHistory([
      report('r2', 20, [line('Milk', 7, 'milk'), line('Milk', 6, 'milk')]),
      report('r1', 10, [line('Milk', 5, 'milk')]),
    ]);
    const entry = history.get('milk');

    expect(entry?.points).toHaveLength(2);
    expect(entry?.points[0]).toMatchObject({ reportId: 'r2', lineTotal: 13, unitPrice: 6.5 });
    expect(previousPrice(entry, entry!.points[0]!)?.unitPrice).toBe(5);
  });
});

describe('priceDelta', () => {
  it('reports the amount and ratio of a price increase', () => {
    expect(priceDelta(6, 5)).toEqual({ amount: 1, ratio: 0.2 });
  });

  it('reports a decrease as a negative amount', () => {
    expect(priceDelta(4, 5)).toEqual({ amount: -1, ratio: -0.2 });
  });

  it('returns null without a usable previous price', () => {
    expect(priceDelta(4, 0)).toBeNull();
  });
});

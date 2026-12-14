import { describe, expect, it } from 'vitest';
import type { Item } from './types';
import { groupPurchaseHistory } from './history';

function purchase(id: string, date: Date): Item {
  return {
    id,
    listId: 'list',
    isleId: null,
    name: id,
    normalizedName: id,
    brand: null,
    quantity: { value: 1, unit: 'unit' },
    status: 'bought',
    boughtAt: {
      toDate: () => date,
      toMillis: () => date.getTime(),
    } as Item['boughtAt'],
    boughtBy: 'uid',
    boughtByName: 'Ana',
    createdBy: 'uid',
    createdByName: 'Ana',
    product: null,
    createdAt: null,
    updatedAt: null,
  };
}

describe('groupPurchaseHistory', () => {
  it('groups purchases less than one hour apart on the same day', () => {
    const items = [
      purchase('a', new Date(2026, 0, 15, 10, 0)),
      purchase('b', new Date(2026, 0, 15, 10, 30)),
      purchase('c', new Date(2026, 0, 15, 12, 0)),
    ];

    const groups = groupPurchaseHistory(items);

    expect(groups).toHaveLength(2);
    expect(groups[0]?.items.map((item) => item.id)).toEqual(['c']);
    expect(groups[1]?.items.map((item) => item.id)).toEqual(['b', 'a']);
    expect(groups[1]?.startAt.getHours()).toBe(10);
    expect(groups[1]?.startAt.getMinutes()).toBe(0);
    expect(groups[1]?.endAt.getMinutes()).toBe(30);
  });

  it('keeps the oldest purchase as the session start and the newest as the end', () => {
    const groups = groupPurchaseHistory([
      purchase('a', new Date(2026, 0, 15, 10, 0)),
      purchase('b', new Date(2026, 0, 15, 10, 45)),
    ]);

    expect(groups[0]?.startAt.getMinutes()).toBe(0);
    expect(groups[0]?.endAt.getMinutes()).toBe(45);
  });

  it('starts a new group at exactly one hour and across days', () => {
    const items = [
      purchase('late', new Date(2026, 0, 15, 11, 0)),
      purchase('early', new Date(2026, 0, 15, 10, 0)),
      purchase('yesterday', new Date(2026, 0, 14, 23, 30)),
    ];

    const groups = groupPurchaseHistory(items);

    expect(groups).toHaveLength(3);
    expect(groups.map((group) => group.items[0]?.id)).toEqual(['late', 'early', 'yesterday']);
  });

  it('ignores active items and unsorted input order', () => {
    const active = purchase('active', new Date(2026, 0, 15, 12, 0));
    active.status = 'active';
    const items = [purchase('older', new Date(2026, 0, 15, 9, 0)), active];

    const groups = groupPurchaseHistory(items);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.items.map((item) => item.id)).toEqual(['older']);
  });
});

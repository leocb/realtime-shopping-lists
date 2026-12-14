import { describe, expect, it } from 'vitest';
import { draftFromItem } from './drafts';
import type { Item } from './types';

const item: Item = {
  id: 'item',
  listId: 'list',
  isleId: 'dairy',
  name: 'Milk',
  normalizedName: 'milk',
  brand: 'Dairy Co',
  quantity: { value: 2, unit: 'l' },
  status: 'bought',
  boughtAt: null,
  boughtBy: 'uid',
  boughtByName: 'Ana',
  createdBy: 'uid',
  createdByName: 'Ana',
  product: null,
  createdAt: null,
  updatedAt: null,
};

describe('draftFromItem', () => {
  it('keeps the editable fields of a bought item without changing its status', () => {
    expect(draftFromItem(item)).toEqual({
      name: 'Milk',
      isleId: 'dairy',
      quantity: { value: 2, unit: 'l' },
      brand: 'Dairy Co',
      product: null,
    });
  });
});

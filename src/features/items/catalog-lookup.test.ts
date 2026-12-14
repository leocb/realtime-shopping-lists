import { describe, expect, it } from 'vitest';
import { cachedProductForBarcode } from './catalog-lookup';
import type { CatalogEntry, ProductInfo } from './types';

const product: ProductInfo = {
  barcode: '7500435141819',
  name: 'Deodorant',
  brand: 'Old Spice',
  imageUrl: 'https://example.com/deodorant.jpg',
  nutriScore: null,
  novaGroup: null,
  allergens: [],
  ingredients: null,
  quantityLabel: null,
  nutrition: null,
};

const entry = (overrides: Partial<CatalogEntry>): CatalogEntry => ({
  id: 'entry',
  listId: 'list',
  name: 'Deodorant',
  normalizedName: 'deodorant',
  barcode: null,
  brand: null,
  imageUrl: null,
  lastIsleId: null,
  lastQuantity: { value: 1, unit: 'unit' },
  product: null,
  useCount: 1,
  lastUsedAt: null,
  ...overrides,
});

describe('cachedProductForBarcode', () => {
  it('returns the stored product for a scanned barcode', () => {
    const catalog = [entry({ barcode: '7500435141819', product })];

    expect(cachedProductForBarcode(catalog, '7500435141819')).toEqual(product);
  });

  it('misses when the catalog has no product for that barcode', () => {
    const catalog = [
      entry({ barcode: '7500435141819', product: null }),
      entry({ barcode: '0000000000000', product }),
      entry({ barcode: null, product }),
    ];

    expect(cachedProductForBarcode(catalog, '7500435141819')).toBeNull();
    expect(cachedProductForBarcode(catalog, '1111111111111')).toBeNull();
  });
});

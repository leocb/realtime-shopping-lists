import { addDoc, updateDoc } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lookupBarcodeRemote } from './barcode-service';
import { refreshCatalogProduct, restoreItem } from './item-service';
import type { CatalogEntry, Item, ProductInfo } from './types';

vi.mock('../../lib/db', () => ({ db: {} }));

vi.mock('./barcode-service', () => ({ lookupBarcodeRemote: vi.fn() }));

vi.mock('firebase/firestore', () => ({
  addDoc: vi.fn(),
  collection: vi.fn(),
  deleteDoc: vi.fn(),
  doc: (_db: unknown, collection: string, id: string) => ({ path: `${collection}/${id}` }),
  onSnapshot: vi.fn(),
  query: vi.fn(),
  serverTimestamp: () => 'timestamp',
  Timestamp: { now: () => 'timestamp' },
  updateDoc: vi.fn(),
  where: vi.fn(),
}));

const product = (overrides: Partial<ProductInfo> = {}): ProductInfo => ({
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
  ...overrides,
});

const entry = (overrides: Partial<CatalogEntry> = {}): CatalogEntry => ({
  id: 'entry-1',
  listId: 'list-1',
  name: 'Deodorant',
  normalizedName: 'deodorant',
  barcode: '7500435141819',
  brand: null,
  imageUrl: null,
  lastIsleId: null,
  lastQuantity: { value: 1, unit: 'unit' },
  product: null,
  useCount: 1,
  lastUsedAt: null,
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('restoreItem', () => {
  it('recreates the removed item with the fields it had before deletion', async () => {
    const item: Item = {
      id: 'deleted-id',
      listId: 'list-1',
      isleId: 'dairy',
      name: 'Milk',
      normalizedName: 'milk',
      brand: 'Dairy Co',
      quantity: { value: 2, unit: 'l' },
      status: 'active',
      boughtAt: null,
      boughtBy: null,
      boughtByName: null,
      createdBy: 'user-1',
      createdByName: 'Ana',
      product: null,
      createdAt: null,
      updatedAt: null,
    };

    await restoreItem(item);

    expect(addDoc).toHaveBeenCalledWith(undefined, {
      listId: 'list-1',
      isleId: 'dairy',
      name: 'Milk',
      normalizedName: 'milk',
      brand: 'Dairy Co',
      quantity: { value: 2, unit: 'l' },
      status: 'active',
      boughtAt: null,
      boughtBy: null,
      boughtByName: null,
      createdBy: 'user-1',
      createdByName: 'Ana',
      product: null,
      createdAt: 'timestamp',
      updatedAt: 'timestamp',
    });
  });
});

describe('refreshCatalogProduct', () => {
  it('pulls the product again and stores the fresh snapshot', async () => {
    vi.mocked(lookupBarcodeRemote).mockResolvedValue(product());

    const result = await refreshCatalogProduct(entry(), 'pt-BR');

    expect(lookupBarcodeRemote).toHaveBeenCalledWith('7500435141819', 'pt-BR');
    expect(result).toEqual(product());
    expect(updateDoc).toHaveBeenCalledWith(
      { path: 'listProducts/entry-1' },
      {
        product: product(),
        imageUrl: 'https://example.com/deodorant.jpg',
        brand: 'Old Spice',
        updatedAt: 'timestamp',
      },
    );
  });

  it('keeps the name and brand the user already edited', async () => {
    vi.mocked(lookupBarcodeRemote).mockResolvedValue(
      product({ brand: 'Provider brand', imageUrl: null }),
    );

    await refreshCatalogProduct(entry({ name: 'My deodorant', brand: 'My brand' }), 'en-US');

    expect(updateDoc).toHaveBeenCalledWith(
      { path: 'listProducts/entry-1' },
      {
        product: product({ brand: 'Provider brand', imageUrl: null }),
        imageUrl: null,
        brand: 'My brand',
        updatedAt: 'timestamp',
      },
    );
  });

  it('does nothing for an entry without a barcode', async () => {
    const result = await refreshCatalogProduct(entry({ barcode: null }), 'en-US');

    expect(result).toBeNull();
    expect(lookupBarcodeRemote).not.toHaveBeenCalled();
    expect(updateDoc).not.toHaveBeenCalled();
  });

  it('keeps the stored snapshot when no provider finds the product', async () => {
    vi.mocked(lookupBarcodeRemote).mockResolvedValue(null);

    const result = await refreshCatalogProduct(entry(), 'en-US');

    expect(result).toBeNull();
    expect(updateDoc).not.toHaveBeenCalled();
  });
});

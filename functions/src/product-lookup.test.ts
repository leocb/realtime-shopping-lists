import { afterEach, describe, expect, it, vi } from 'vitest';
import { lookupProduct } from './product-lookup';

const response = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;

const openFoodFactsProduct = {
  product_name: 'Milk',
  brands: 'Farm',
  image_front_url: 'https://example.com/milk.jpg',
  nutriscore_grade: 'a',
  nova_group: 1,
  allergens_tags: ['en:milk'],
  ingredients_text: 'Milk',
  quantity: '1 L',
  nutriments: { 'energy-kcal_100g': 42, proteins_100g: 3.4 },
};

type FetchMock = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const mockFetch = () => {
  const fetchMock = vi.fn<FetchMock>();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('lookupProduct', () => {
  it('returns the Open Food Facts product without trying BarcodeReport', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockResolvedValue(response({ product: openFoodFactsProduct }));

    const product = await lookupProduct('3017620422003', 'en-US', 'test-key');

    expect(product?.name).toBe('Milk');
    expect(product?.nutriScore).toBe('a');
    expect(product?.allergens).toEqual(['milk']);
    expect(product?.nutrition).toEqual({ energyKcal: 42, proteins: 3.4 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('openfoodfacts');
  });

  it('falls back to BarcodeReport when Open Food Facts has no product', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) => {
      if (String(input).includes('openfoodfacts')) {
        return response({ product: undefined });
      }
      return response({ title: 'Batteries', brand: 'ACME', quantity: '4 pack' });
    });

    const product = await lookupProduct('3017620422003', 'en-US', 'test-key');

    expect(product).toEqual({
      barcode: '3017620422003',
      name: 'Batteries',
      brand: 'ACME',
      imageUrl: null,
      nutriScore: null,
      novaGroup: null,
      allergens: [],
      ingredients: null,
      quantityLabel: '4 pack',
      nutrition: null,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('barcodereport');
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toEqual({ Authorization: 'Bearer test-key' });
  });

  it('stops after Open Food Facts when no BarcodeReport key is saved', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockResolvedValue(response({ product: undefined }));

    const product = await lookupProduct('3017620422003', 'en-US');

    expect(product).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null when neither provider finds the product', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) => {
      if (String(input).includes('openfoodfacts')) {
        return response({ product: undefined });
      }
      return response({ title: null });
    });

    const product = await lookupProduct('3017620422003', 'en-US', 'test-key');

    expect(product).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

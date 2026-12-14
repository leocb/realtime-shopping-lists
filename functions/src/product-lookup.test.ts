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

const isOpenFacts = (input: RequestInfo | URL) => String(input).includes('facts.org');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('lookupProduct', () => {
  it('maps every Open Food Facts field without calling the fallbacks', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) =>
      String(input).includes('openfoodfacts')
        ? response({ product: openFoodFactsProduct })
        : response({ product: undefined }),
    );

    const product = await lookupProduct('3017620422003', 'en-US', {
      barcodeReportKey: 'br-key',
      goUpcKey: 'go-key',
    });

    expect(product).toEqual({
      barcode: '3017620422003',
      name: 'Milk',
      brand: 'Farm',
      imageUrl: 'https://example.com/milk.jpg',
      nutriScore: 'a',
      novaGroup: 1,
      allergens: ['milk'],
      ingredients: 'Milk',
      quantityLabel: '1 L',
      nutrition: { energyKcal: 42, proteins: 3.4 },
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('barcodereport'))).toBe(
      false,
    );
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('go-upc'))).toBe(false);
  });

  it('keeps the most complete product across the four open databases', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('openbeautyfacts')) {
        return response({
          product: {
            product_name: 'Deodorant',
            brands: 'Old Spice',
            image_front_url: 'https://example.com/deodorant.jpg',
            ingredients_text: 'Water',
            quantity: '93 g',
          },
        });
      }
      if (url.includes('openfoodfacts')) {
        return response({ product: { product_name: 'Deodorant' } });
      }
      return response({ product: undefined });
    });

    const product = await lookupProduct('7500435141819', 'en-US', {
      barcodeReportKey: 'br-key',
      goUpcKey: 'go-key',
    });

    expect(product?.brand).toBe('Old Spice');
    expect(product?.imageUrl).toBe('https://example.com/deodorant.jpg');
    expect(product?.ingredients).toBe('Water');
    expect(product?.quantityLabel).toBe('93 g');
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('barcodereport'))).toBe(
      false,
    );
  });

  it('breaks a tie in the open databases by food, beauty, products, pet food', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('openbeautyfacts')) {
        return response({ product: { product_name: 'Beauty product', brands: 'Same' } });
      }
      if (url.includes('openproductsfacts')) {
        return response({ product: { product_name: 'Products product', brands: 'Same' } });
      }
      return response({ product: undefined });
    });

    const product = await lookupProduct('7500435141819', 'en-US');

    expect(product?.name).toBe('Beauty product');
  });

  it('queries the four open databases in parallel', async () => {
    const fetchMock = mockFetch();
    let started = 0;
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    fetchMock.mockImplementation(async () => {
      started += 1;
      if (started === 4) release();
      await gate;
      return response({ product: undefined });
    });

    const product = await lookupProduct('3017620422003', 'en-US');

    expect(product).toBeNull();
    expect(started).toBe(4);
  }, 2000);

  it('asks BarcodeReport and Go-UPC only when every open database misses', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (isOpenFacts(input)) return response({ product: undefined });
      if (url.includes('barcodereport')) {
        return response({ title: 'Barcode product', brand: 'BarcodeBrand', quantity: '1 pack' });
      }
      return response({
        product: {
          name: 'Go product',
          brand: 'GoBrand',
          imageUrl: 'https://example.com/go.jpg',
          ingredients: { text: 'Water' },
        },
      });
    });

    const product = await lookupProduct('7500435141819', 'en-US', {
      barcodeReportKey: 'br-key',
      goUpcKey: 'go-key',
    });

    expect(product?.name).toBe('Go product');
    expect(product?.imageUrl).toBe('https://example.com/go.jpg');
    expect(product?.ingredients).toBe('Water');
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('prefers Go-UPC when both fallbacks are equally complete', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) => {
      if (isOpenFacts(input)) return response({ product: undefined });
      if (String(input).includes('barcodereport')) {
        return response({ title: 'Barcode product', brand: 'ACME' });
      }
      return response({ product: { name: 'Go product', brand: 'Old Spice' } });
    });

    const product = await lookupProduct('7500435141819', 'en-US', {
      barcodeReportKey: 'br-key',
      goUpcKey: 'go-key',
    });

    expect(product?.name).toBe('Go product');
    expect(product?.brand).toBe('Old Spice');
  });

  it('queries both fallbacks in parallel', async () => {
    const fetchMock = mockFetch();
    let started = 0;
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    fetchMock.mockImplementation(async (input) => {
      if (isOpenFacts(input)) return response({ product: undefined });
      started += 1;
      if (started === 2) release();
      await gate;
      return String(input).includes('barcodereport')
        ? response({ title: 'Barcode product', brand: 'ACME' })
        : response({ product: { name: 'Go product', brand: 'Old Spice' } });
    });

    const product = await lookupProduct('7500435141819', 'en-US', {
      barcodeReportKey: 'br-key',
      goUpcKey: 'go-key',
    });

    expect(started).toBe(2);
    expect(product?.name).toBe('Go product');
  }, 2000);

  it('skips a fallback without a saved key', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) => {
      if (isOpenFacts(input)) return response({ product: undefined });
      if (String(input).includes('barcodereport')) return response({ title: 'Barcode product' });
      return response({ product: { name: 'Go product' } });
    });

    const barcodeReportOnly = await lookupProduct('3017620422003', 'en-US', {
      barcodeReportKey: 'br-key',
    });
    expect(barcodeReportOnly?.name).toBe('Barcode product');
    expect(fetchMock).toHaveBeenCalledTimes(5);

    fetchMock.mockClear();
    const goUpcOnly = await lookupProduct('3017620422003', 'en-US', { goUpcKey: 'go-key' });
    expect(goUpcOnly?.name).toBe('Go product');
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('barcodereport'))).toBe(
      false,
    );
  });

  it('stops after the open databases when no key is saved', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockResolvedValue(response({ product: undefined }));

    const product = await lookupProduct('3017620422003', 'en-US');

    expect(product).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('keeps a successful open database when another request fails', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('openfoodfacts')) throw new Error('network down');
      if (url.includes('openbeautyfacts')) {
        return response({ product: { product_name: 'Deodorant', brands: 'Old Spice' } });
      }
      return response({ product: undefined });
    });

    const product = await lookupProduct('7500435141819', 'en-US');

    expect(product?.name).toBe('Deodorant');
    expect(product?.brand).toBe('Old Spice');
  });

  it('returns null when the fallbacks find nothing', async () => {
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) => {
      if (isOpenFacts(input)) return response({ product: undefined });
      if (String(input).includes('barcodereport')) return response({ title: null });
      return response({ product: { name: null } });
    });

    const product = await lookupProduct('3017620422003', 'en-US', {
      barcodeReportKey: 'br-key',
      goUpcKey: 'go-key',
    });

    expect(product).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });
});

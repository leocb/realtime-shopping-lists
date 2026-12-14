import type { CatalogEntry, ProductInfo } from './types';

export function cachedProductForBarcode(
  catalog: CatalogEntry[],
  barcode: string,
): ProductInfo | null {
  return catalog.find((entry) => entry.barcode === barcode)?.product ?? null;
}

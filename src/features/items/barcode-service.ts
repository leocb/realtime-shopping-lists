import { httpsCallable } from 'firebase/functions';
import { functions } from '../../lib/functions';
import type { ProductInfo } from './types';

export async function lookupBarcodeRemote(
  barcode: string,
  locale: string,
): Promise<ProductInfo | null> {
  const response = await httpsCallable<
    { barcode: string; locale: string },
    { product: ProductInfo | null; provider: string }
  >(
    functions,
    'lookupBarcode',
  )({ barcode, locale });
  return response.data.product;
}

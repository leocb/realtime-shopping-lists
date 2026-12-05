import type { Timestamp } from 'firebase/firestore';

export const UNITS = ['ml', 'l', 'g', 'kg', 'unit', 'pack', 'dozen'] as const;
export type Unit = (typeof UNITS)[number];
export const DEFAULT_UNIT: Unit = 'unit';

export type Quantity = {
  value: number;
  unit: Unit;
};

export type ItemStatus = 'active' | 'bought';

export type ProductInfo = {
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  nutriScore: string | null;
  novaGroup: number | null;
  allergens: string[];
  ingredients: string | null;
  quantityLabel: string | null;
  nutrition: Record<string, number> | null;
};

export type Item = {
  id: string;
  listId: string;
  isleId: string | null;
  name: string;
  normalizedName: string;
  quantity: Quantity;
  status: ItemStatus;
  boughtAt: Timestamp | null;
  boughtBy: string | null;
  boughtByName: string | null;
  createdBy: string;
  createdByName: string;
  createdByPhotoUrl: string | null;
  product: ProductInfo | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

export type ItemDraft = {
  name: string;
  isleId: string | null;
  quantity: Quantity;
  product?: ProductInfo | null;
};

export type CatalogEntry = {
  id: string;
  listId: string;
  name: string;
  normalizedName: string;
  barcode: string | null;
  brand: string | null;
  imageUrl: string | null;
  lastIsleId: string | null;
  lastQuantity: Quantity;
  product: ProductInfo | null;
  useCount: number;
  lastUsedAt: Timestamp | null;
};

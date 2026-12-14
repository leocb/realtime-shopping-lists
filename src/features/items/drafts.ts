import type { Item, ItemDraft } from './types';

export function draftFromItem(item: Item): ItemDraft {
  return {
    name: item.name,
    isleId: item.isleId,
    quantity: item.quantity,
    brand: item.brand,
    product: item.product,
  };
}

import { useEffect, useState } from 'react';
import { subscribeCatalog, subscribeItems } from './item-service';
import type { CatalogEntry, Item } from './types';

export function useListItems(listId: string): { items: Item[]; loading: boolean } {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return subscribeItems(listId, (next) => {
      setItems(next);
      setLoading(false);
    });
  }, [listId]);

  return { items, loading };
}

export function useListCatalog(listId: string): CatalogEntry[] {
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);

  useEffect(() => {
    return subscribeCatalog(listId, setCatalog);
  }, [listId]);

  return catalog;
}

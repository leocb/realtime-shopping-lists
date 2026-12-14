import { useEffect, useState } from 'react';
import { subscribeListAliases } from './alias-service';
import type { PlaceAlias } from './types';

export function useListAliases(listId: string): PlaceAlias[] {
  const [aliases, setAliases] = useState<PlaceAlias[]>([]);

  useEffect(() => {
    return subscribeListAliases(listId, setAliases);
  }, [listId]);

  return aliases;
}

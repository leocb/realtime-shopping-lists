import { useEffect, useState } from 'react';
import { getDoc, doc } from 'firebase/firestore';
import { db } from '../../lib/db';
import { fetchPlaces } from '../places/place-service';
import { mapList, subscribeMemberships } from './list-service';
import { sortByLastUsed } from './list-service';
import type { ListCard } from './types';

export function useLists(uid: string): { cards: ListCard[]; loading: boolean } {
  const [cards, setCards] = useState<ListCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let generation = 0;

    const unsubscribe = subscribeMemberships(uid, (memberships) => {
      const current = ++generation;
      void (async () => {
        const [listSnapshots, placeLists] = await Promise.all([
          Promise.all(memberships.map((membership) => getDoc(doc(db, 'lists', membership.listId)))),
          Promise.all(memberships.map((membership) => fetchPlaces(membership.listId))),
        ]);

        const next: ListCard[] = [];
        listSnapshots.forEach((snapshot, index) => {
          if (!snapshot.exists()) return;
          next.push({
            list: mapList(snapshot.id, snapshot.data()),
            membership: memberships[index],
            places: placeLists[index] ?? [],
          });
        });

        if (current !== generation) return;
        setCards(sortByLastUsed(next));
        setLoading(false);
      })().catch(() => {
        if (current !== generation) return;
        setCards([]);
        setLoading(false);
      });
    });

    return unsubscribe;
  }, [uid]);

  return { cards, loading };
}

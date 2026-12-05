import { useEffect, useState } from 'react';
import { getDoc, doc } from 'firebase/firestore';
import { db } from '../../lib/db';
import { fetchPlace } from '../places/place-service';
import type { Place } from '../places/types';
import { subscribeMemberships } from './list-service';
import { sortByLastUsed } from './list-service';
import type { ListCard, ListRecord, Membership } from './types';

export function useLists(uid: string): { cards: ListCard[]; loading: boolean } {
  const [cards, setCards] = useState<ListCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let generation = 0;

    const unsubscribe = subscribeMemberships(uid, (memberships) => {
      const current = ++generation;
      void (async () => {
        const listSnapshots = await Promise.all(
          memberships.map((membership) => getDoc(doc(db, 'lists', membership.listId))),
        );

        const placeIds = [
          ...new Set(
            listSnapshots
              .filter((snapshot) => snapshot.exists())
              .map((snapshot) => snapshot.data().placeId as string)
              .filter(Boolean),
          ),
        ];
        const places = await Promise.all(placeIds.map((placeId) => fetchPlace(placeId)));
        const placeById = new Map<string, Place>(
          places
            .filter((place): place is Place => place !== null)
            .map((place) => [place.id, place]),
        );

        const next: ListCard[] = [];
        listSnapshots.forEach((snapshot, index) => {
          if (!snapshot.exists()) return;
          const data = snapshot.data();
          const membership: Membership = memberships[index];
          const list: ListRecord = {
            id: snapshot.id,
            ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
            name: typeof data.name === 'string' ? data.name : '',
            placeId: typeof data.placeId === 'string' ? data.placeId : '',
            currency: typeof data.currency === 'string' ? data.currency : 'USD',
            lastActivityAt: data.lastActivityAt ?? null,
            createdAt: data.createdAt ?? null,
          };
          next.push({
            list,
            membership,
            place: placeById.get(list.placeId) ?? null,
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

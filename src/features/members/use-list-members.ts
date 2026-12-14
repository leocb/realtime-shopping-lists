import { useEffect, useState } from 'react';
import type { Membership } from '../lists/types';
import { subscribeMembers } from './member-service';

export function useListMembers(listId: string): Membership[] {
  const [members, setMembers] = useState<Membership[]>([]);

  useEffect(() => {
    return subscribeMembers(listId, setMembers);
  }, [listId]);

  return members;
}

import type { User } from 'firebase/auth';
import type { UserProfile } from './types';

export function useProfileName(profile: UserProfile | null, user: User | null): string {
  return profile?.displayName || user?.displayName || user?.email || '';
}

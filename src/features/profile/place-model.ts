import type { UserProfile } from './types';

export const PLACE_MODEL_VERSION = 3;

export type PlaceModelMigrationAction = 'skip' | 'mark' | 'migrate';

export function placeModelMigrationAction(
  profile: UserProfile | null,
  profileLoading: boolean,
  storedVersion: string | null,
): PlaceModelMigrationAction {
  if (profileLoading || !profile) return 'skip';
  if (storedVersion === String(PLACE_MODEL_VERSION)) return 'skip';
  return profile.placeModelVersion === PLACE_MODEL_VERSION ? 'mark' : 'migrate';
}

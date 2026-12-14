import { httpsCallable } from 'firebase/functions';
import { functions } from '../../lib/functions';

export const PLACE_MODEL_VERSION = 3;

export async function migratePlaceModelRemote(): Promise<void> {
  await httpsCallable(functions, 'migratePlaceModel')({});
}

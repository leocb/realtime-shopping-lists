import { httpsCallable } from 'firebase/functions';
import { functions } from '../../lib/functions';
import { PLACE_MODEL_VERSION } from '../profile/place-model';

export { PLACE_MODEL_VERSION };

export async function migratePlaceModelRemote(): Promise<void> {
  await httpsCallable(functions, 'migratePlaceModel')({});
}

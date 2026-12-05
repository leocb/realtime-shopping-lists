import { httpsCallable } from 'firebase/functions';
import { AppError, toAppError } from '../../lib/errors';
import { functions } from '../../lib/functions';

export async function deleteAccount(): Promise<void> {
  try {
    await httpsCallable(functions, 'deleteAccount')({});
  } catch (error) {
    const appError = toAppError(error);
    throw appError.code === 'unknown' ? new AppError('delete_failed') : appError;
  }
}

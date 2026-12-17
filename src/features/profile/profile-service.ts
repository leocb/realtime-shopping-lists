import { serverTimestamp, setDoc, doc } from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import type { User } from 'firebase/auth';
import { AppError, toAppError } from '../../lib/errors';
import { db } from '../../lib/db';
import { resizeImageToJpeg } from '../../lib/image';
import { storage } from '../../lib/storage';
import { updateUserIdentity } from '../auth/auth-actions';
import { PLACE_MODEL_VERSION } from './place-model';
import type { UserProfile } from './types';

const MAX_FILE_SIZE = 15 * 1024 * 1024;

export type SaveProfileInput = {
  displayName: string;
  photoFile?: File | null;
  removePhoto?: boolean;
};

export async function saveProfile(
  user: User,
  existing: UserProfile | null,
  input: SaveProfileInput,
): Promise<void> {
  const displayName = input.displayName.trim();
  if (displayName.length === 0) throw new AppError('name_required');
  if (displayName.length > 60) throw new AppError('name_too_long');

  let photoUrl = existing?.photoUrl ?? null;
  let photoPath = existing?.photoPath ?? null;

  try {
    if (input.removePhoto && photoPath) {
      await deleteObject(ref(storage, photoPath)).catch(() => undefined);
      photoUrl = null;
      photoPath = null;
    }

    if (input.photoFile) {
      if (input.photoFile.size > MAX_FILE_SIZE) throw new AppError('photo_too_large');
      const blob = await resizeImageToJpeg(input.photoFile);
      const nextPath = `avatars/${user.uid}/${Date.now()}.jpg`;
      const objectRef = ref(storage, nextPath);
      await uploadBytes(objectRef, blob, { contentType: 'image/jpeg' });
      const nextUrl = await getDownloadURL(objectRef);

      if (photoPath && photoPath !== nextPath) {
        await deleteObject(ref(storage, photoPath)).catch(() => undefined);
      }

      photoUrl = nextUrl;
      photoPath = nextPath;
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (input.photoFile || input.removePhoto) throw new AppError('upload_failed');
    throw toAppError(error);
  }

  await setDoc(
    doc(db, 'users', user.uid),
    {
      displayName,
      photoUrl,
      photoPath,
      updatedAt: serverTimestamp(),
      ...(existing ? {} : { createdAt: serverTimestamp(), placeModelVersion: PLACE_MODEL_VERSION }),
    },
    { merge: true },
  );

  await updateUserIdentity(displayName, photoUrl);
}

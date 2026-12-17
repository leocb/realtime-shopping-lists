// Pins that a new profile is stamped with the current place model version, so
// the first load skips the one-time migration reload, while an older profile
// keeps its stored version until the migration actually rewrites it.
import { setDoc } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveProfile } from './profile-service';

vi.mock('../../lib/db', () => ({ db: {} }));
vi.mock('../../lib/storage', () => ({ storage: {} }));
vi.mock('../../lib/image', () => ({ resizeImageToJpeg: vi.fn() }));
vi.mock('../auth/auth-actions', () => ({ updateUserIdentity: vi.fn() }));
vi.mock('firebase/storage', () => ({
  deleteObject: vi.fn(),
  getDownloadURL: vi.fn(),
  ref: vi.fn(),
  uploadBytes: vi.fn(),
}));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, collection: string, id: string) => ({ path: `${collection}/${id}` }),
  serverTimestamp: () => 'timestamp',
  setDoc: vi.fn(),
}));

const user = { uid: 'uid-1' } as never;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('saveProfile', () => {
  it('stamps a new profile with the current place model version', async () => {
    await saveProfile(user, null, { displayName: 'Ana' });

    expect(setDoc).toHaveBeenCalledWith(
      { path: 'users/uid-1' },
      {
        displayName: 'Ana',
        photoUrl: null,
        photoPath: null,
        updatedAt: 'timestamp',
        createdAt: 'timestamp',
        placeModelVersion: 3,
      },
      { merge: true },
    );
  });

  it('does not stamp an older profile before the migration has run', async () => {
    await saveProfile(
      user,
      {
        displayName: 'Ana',
        photoUrl: null,
        photoPath: null,
        locale: null,
        theme: null,
        hasBarcodeReportKey: false,
        hasGoUpcKey: false,
        nfcePricingEnabled: false,
        notificationsEnabled: true,
        placeModelVersion: 0,
      },
      { displayName: 'Ana Maria' },
    );

    const written = vi.mocked(setDoc).mock.calls[0]?.[1] as Record<string, unknown>;
    expect(written.displayName).toBe('Ana Maria');
    expect(written).not.toHaveProperty('placeModelVersion');
    expect(written).not.toHaveProperty('createdAt');
  });
});

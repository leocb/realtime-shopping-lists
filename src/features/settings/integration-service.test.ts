import { setDoc, updateDoc } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { removeBarcodeReportKey, removeGoUpcKey, saveIntegrationKeys } from './integration-service';

vi.mock('../../lib/db', () => ({ db: {} }));

vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, collection: string, id: string) => ({ path: `${collection}/${id}` }),
  updateDoc: vi.fn(),
  setDoc: vi.fn(),
  serverTimestamp: () => 'timestamp',
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('saveIntegrationKeys', () => {
  it('mirrors both keys and stores them without leaking the mirror flags', async () => {
    await saveIntegrationKeys('uid-1', {
      barcodeReportKey: ' br-key ',
      goUpcKey: ' go-key ',
    });

    expect(updateDoc).toHaveBeenCalledWith(
      { path: 'users/uid-1' },
      {
        hasBarcodeReportKey: true,
        hasGoUpcKey: true,
        updatedAt: 'timestamp',
      },
    );
    expect(setDoc).toHaveBeenCalledWith(
      { path: 'userSecrets/uid-1' },
      {
        barcodeReportKey: 'br-key',
        goUpcKey: 'go-key',
        updatedAt: 'timestamp',
      },
      { merge: true },
    );
  });

  it('saves only the key that was filled', async () => {
    await saveIntegrationKeys('uid-1', { goUpcKey: 'go-key' });

    expect(updateDoc).toHaveBeenCalledWith(
      { path: 'users/uid-1' },
      {
        hasGoUpcKey: true,
        updatedAt: 'timestamp',
      },
    );
    expect(setDoc).toHaveBeenCalledWith(
      { path: 'userSecrets/uid-1' },
      { goUpcKey: 'go-key', updatedAt: 'timestamp' },
      { merge: true },
    );
  });

  it('writes nothing secret when both fields are empty', async () => {
    await saveIntegrationKeys('uid-1', { barcodeReportKey: ' ', goUpcKey: '' });

    expect(updateDoc).toHaveBeenCalledTimes(1);
    expect(setDoc).not.toHaveBeenCalled();
  });
});

describe('remove integration keys', () => {
  it('clears the BarcodeReport key and its mirror', async () => {
    await removeBarcodeReportKey('uid-1');

    expect(setDoc).toHaveBeenCalledWith(
      { path: 'userSecrets/uid-1' },
      { barcodeReportKey: null, updatedAt: 'timestamp' },
      { merge: true },
    );
    expect(updateDoc).toHaveBeenCalledWith(
      { path: 'users/uid-1' },
      {
        hasBarcodeReportKey: false,
        updatedAt: 'timestamp',
      },
    );
  });

  it('keeps the Go-UPC key when the BarcodeReport key is removed', async () => {
    await removeBarcodeReportKey('uid-1');

    const secrets = vi.mocked(setDoc).mock.calls[0]?.[1] as Record<string, unknown>;
    expect(secrets).not.toHaveProperty('goUpcKey');
  });

  it('clears the Go-UPC key and its mirror', async () => {
    await removeGoUpcKey('uid-1');

    expect(setDoc).toHaveBeenCalledWith(
      { path: 'userSecrets/uid-1' },
      { goUpcKey: null, updatedAt: 'timestamp' },
      { merge: true },
    );
    expect(updateDoc).toHaveBeenCalledWith(
      { path: 'users/uid-1' },
      {
        hasGoUpcKey: false,
        updatedAt: 'timestamp',
      },
    );
  });
});

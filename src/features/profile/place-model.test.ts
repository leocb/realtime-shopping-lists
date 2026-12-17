// Pins that a new account waiting at onboarding never calls the one-time place
// model migration or reloads the app, while an older completed profile still
// runs the migration once per browser.
import { describe, expect, it } from 'vitest';
import { placeModelMigrationAction } from './place-model';
import type { UserProfile } from './types';

const profile = (placeModelVersion: number): UserProfile => ({
  displayName: 'Ana',
  photoUrl: null,
  photoPath: null,
  locale: null,
  theme: null,
  hasBarcodeReportKey: false,
  hasGoUpcKey: false,
  nfcePricingEnabled: false,
  notificationsEnabled: true,
  placeModelVersion,
});

describe('placeModelMigrationAction', () => {
  it('skips while the profile is loading or not created yet', () => {
    expect(placeModelMigrationAction(null, true, null)).toBe('skip');
    expect(placeModelMigrationAction(null, false, null)).toBe('skip');
  });

  it('only marks a current profile without calling the migration', () => {
    expect(placeModelMigrationAction(profile(3), false, null)).toBe('mark');
  });

  it('migrates an older profile once per browser', () => {
    expect(placeModelMigrationAction(profile(0), false, null)).toBe('migrate');
    expect(placeModelMigrationAction(profile(0), false, '3')).toBe('skip');
  });
});

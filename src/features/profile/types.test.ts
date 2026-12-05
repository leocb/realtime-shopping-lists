import { describe, expect, it } from 'vitest';
import { hasCompletedProfile, type UserProfile } from './types';

const base: UserProfile = {
  displayName: '',
  photoUrl: null,
  photoPath: null,
  locale: null,
  theme: null,
  barcodeProvider: 'openfoodfacts',
  hasOpenRouterKey: false,
  hasBarcodeReportKey: false,
  notificationsEnabled: true,
};

describe('hasCompletedProfile', () => {
  it('requires a non-empty display name', () => {
    expect(hasCompletedProfile(null)).toBe(false);
    expect(hasCompletedProfile(base)).toBe(false);
    expect(hasCompletedProfile({ ...base, displayName: '   ' })).toBe(false);
    expect(hasCompletedProfile({ ...base, displayName: 'Ana' })).toBe(true);
  });
});

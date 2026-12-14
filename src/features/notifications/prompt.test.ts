import { describe, expect, it } from 'vitest';
import { shouldPromptForNotifications, type NotificationPromptState } from './prompt';

const base: NotificationPromptState = {
  supported: true,
  configured: true,
  permission: 'default',
  prompted: false,
  enabled: true,
  requiresInstall: false,
};

describe('shouldPromptForNotifications', () => {
  it('asks on the first eligible open', () => {
    expect(shouldPromptForNotifications(base)).toBe(true);
  });

  it('does not ask again after the prompt was shown', () => {
    expect(shouldPromptForNotifications({ ...base, prompted: true })).toBe(false);
  });

  it('does not ask when push is unavailable or already decided', () => {
    expect(shouldPromptForNotifications({ ...base, configured: false })).toBe(false);
    expect(shouldPromptForNotifications({ ...base, supported: false })).toBe(false);
    expect(shouldPromptForNotifications({ ...base, enabled: false })).toBe(false);
    expect(shouldPromptForNotifications({ ...base, permission: 'denied' })).toBe(false);
    expect(shouldPromptForNotifications({ ...base, permission: 'granted' })).toBe(false);
  });

  it('does not ask on iOS before the app is installed', () => {
    expect(shouldPromptForNotifications({ ...base, requiresInstall: true })).toBe(false);
  });
});

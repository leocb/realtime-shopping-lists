import { describe, expect, it } from 'vitest';
import { notificationTarget } from './notification-target';

describe('notificationTarget', () => {
  it('prefers the FCM web push link', () => {
    expect(
      notificationTarget({
        FCM_MSG: { fcmOptions: { link: '/lists/abc' }, data: { url: '/lists/old' } },
      }),
    ).toBe('/lists/abc');
  });

  it('falls back to the data url for older payloads', () => {
    expect(notificationTarget({ FCM_MSG: { data: { url: '/lists/abc' } } })).toBe('/lists/abc');
    expect(notificationTarget({ url: '/lists/abc' })).toBe('/lists/abc');
  });

  it('returns home when no link is present', () => {
    expect(notificationTarget(null)).toBe('/');
    expect(notificationTarget({})).toBe('/');
    expect(notificationTarget({ url: '' })).toBe('/');
  });
});

/**
 * Pins that a ready update is applied on the user's next navigation and only
 * then: no reload while nothing changed, no reload for a re-render of the same
 * location, and never twice.
 */
import { describe, expect, it, vi } from 'vitest';
import { applyUpdateOnNextNavigation, type NavigationSource } from './apply-update-on-navigation';
import type { ServiceWorkerUpdate } from './service-worker-update';

function fakeRouter(initialKey = 'home') {
  const listeners = new Set<(snapshot: { location: { key: string } }) => void>();
  const router: NavigationSource = {
    state: { location: { key: initialKey } },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    router,
    emit: (key: string) => {
      router.state = { location: { key } };
      listeners.forEach((listener) => listener(router.state));
    },
  };
}

function fakeUpdate(ready: boolean): ServiceWorkerUpdate {
  return { isReady: () => ready, dispose: () => undefined };
}

describe('applyUpdateOnNextNavigation', () => {
  it('does not reload while no newer worker is ready', () => {
    const { router, emit } = fakeRouter();
    const reload = vi.fn();

    applyUpdateOnNextNavigation(router, fakeUpdate(false), reload);
    emit('list');
    emit('settings');

    expect(reload).not.toHaveBeenCalled();
  });

  it('reloads once on the first navigation after the update is ready', () => {
    const { router, emit } = fakeRouter();
    const reload = vi.fn();

    applyUpdateOnNextNavigation(router, fakeUpdate(true), reload);

    expect(reload).not.toHaveBeenCalled();
    emit('list');
    expect(reload).toHaveBeenCalledTimes(1);
    emit('settings');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('ignores a re-render of the location it already shows', () => {
    const { router, emit } = fakeRouter();
    const reload = vi.fn();

    applyUpdateOnNextNavigation(router, fakeUpdate(true), reload);
    emit('home');

    expect(reload).not.toHaveBeenCalled();
  });

  it('stops listening once the subscription is dropped', () => {
    const { router, emit } = fakeRouter();
    const reload = vi.fn();

    const unsubscribe = applyUpdateOnNextNavigation(router, fakeUpdate(true), reload);
    unsubscribe();
    emit('list');

    expect(reload).not.toHaveBeenCalled();
  });
});

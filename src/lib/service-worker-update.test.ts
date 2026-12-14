/**
 * Pins that a first install is not reported as an update. A page that had no
 * worker when it loaded is already running the shell that worker serves, so
 * reloading it would change nothing and cost the user a refresh for free.
 */
import { describe, expect, it } from 'vitest';
import {
  type ServiceWorkerControllerSource,
  watchServiceWorkerUpdate,
} from './service-worker-update';

function fakeContainer(controlled: boolean) {
  const target = new EventTarget();
  const container: ServiceWorkerControllerSource = {
    controller: controlled ? {} : null,
    addEventListener: (type, listener) => target.addEventListener(type, listener),
    removeEventListener: (type, listener) => target.removeEventListener(type, listener),
  };
  return {
    container,
    takeOver: () => target.dispatchEvent(new Event('controllerchange')),
  };
}

describe('watchServiceWorkerUpdate', () => {
  it('ignores the first worker claiming an uncontrolled page', () => {
    const { container, takeOver } = fakeContainer(false);
    const update = watchServiceWorkerUpdate(container);

    takeOver();

    expect(update.isReady()).toBe(false);
  });

  it('reports a worker that takes over from an older one', () => {
    const { container, takeOver } = fakeContainer(true);
    const update = watchServiceWorkerUpdate(container);

    takeOver();

    expect(update.isReady()).toBe(true);
  });

  it('stops listening after dispose', () => {
    const { container, takeOver } = fakeContainer(true);
    const update = watchServiceWorkerUpdate(container);

    update.dispose();
    takeOver();

    expect(update.isReady()).toBe(false);
  });

  it('stays calm without a service worker container', () => {
    const update = watchServiceWorkerUpdate(null);

    expect(update.isReady()).toBe(false);
  });
});

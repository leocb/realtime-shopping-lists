import type { ServiceWorkerUpdate } from './service-worker-update';

type NavigationSnapshot = { location: { key: string } };

export interface NavigationSource {
  state: NavigationSnapshot;
  subscribe: (listener: (snapshot: NavigationSnapshot) => void) => () => void;
}

/**
 * Reloads on the first in-app navigation made after a newer worker is ready.
 * A service worker only serves the next document request, so an open SPA keeps
 * running the bundle it booted with until the page itself reloads.
 */
export function applyUpdateOnNextNavigation(
  router: NavigationSource,
  update: ServiceWorkerUpdate,
  reload: () => void,
): () => void {
  let lastKey = router.state.location.key;
  let reloaded = false;

  return router.subscribe((snapshot) => {
    if (snapshot.location.key === lastKey) return;
    lastKey = snapshot.location.key;
    if (reloaded || !update.isReady()) return;
    reloaded = true;
    reload();
  });
}

/**
 * Boundary for the part of `ServiceWorkerContainer` this module reads, so a
 * test can hand it a plain event target instead of a browser registration.
 */
export interface ServiceWorkerControllerSource {
  readonly controller: unknown;
  addEventListener: (type: 'controllerchange', listener: () => void) => void;
  removeEventListener: (type: 'controllerchange', listener: () => void) => void;
}

export interface ServiceWorkerUpdate {
  /** True once a newer worker controls a page an older worker was serving. */
  isReady: () => boolean;
  dispose: () => void;
}

export function watchServiceWorkerUpdate(
  container: ServiceWorkerControllerSource | null = navigator.serviceWorker ?? null,
): ServiceWorkerUpdate {
  // A worker that was already controlling the page when it loaded did not
  // replace anything: the page is running what that worker served. Only a claim
  // that follows a loaded page means a newer worker is ready.
  const hadController = container?.controller != null;
  let ready = false;

  const onControllerChange = () => {
    if (hadController) ready = true;
  };

  container?.addEventListener('controllerchange', onControllerChange);

  return {
    isReady: () => ready,
    dispose: () => container?.removeEventListener('controllerchange', onControllerChange),
  };
}

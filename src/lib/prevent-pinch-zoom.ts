type GestureEventName = 'gesturestart' | 'gesturechange' | 'gestureend';

const GESTURE_EVENTS: GestureEventName[] = ['gesturestart', 'gesturechange', 'gestureend'];

export function preventPinchZoom(): () => void {
  const block = (event: Event) => event.preventDefault();
  const blockMultiTouch = (event: TouchEvent) => {
    if (event.touches.length > 1) event.preventDefault();
  };

  GESTURE_EVENTS.forEach((name) => document.addEventListener(name, block, { passive: false }));
  document.addEventListener('touchmove', blockMultiTouch, { passive: false });

  return () => {
    GESTURE_EVENTS.forEach((name) => document.removeEventListener(name, block));
    document.removeEventListener('touchmove', blockMultiTouch);
  };
}

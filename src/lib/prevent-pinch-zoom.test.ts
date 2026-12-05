import { afterEach, describe, expect, it } from 'vitest';
import { preventPinchZoom } from './prevent-pinch-zoom';

let cleanup: (() => void) | null = null;

afterEach(() => {
  cleanup?.();
  cleanup = null;
});

describe('preventPinchZoom', () => {
  it('blocks Safari gesture zoom events', () => {
    cleanup = preventPinchZoom();

    const event = new Event('gesturestart', { cancelable: true });
    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  });

  it('blocks a two finger move', () => {
    cleanup = preventPinchZoom();

    const event = new Event('touchmove', { cancelable: true });
    Object.defineProperty(event, 'touches', { value: [{}, {}] });
    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  });

  it('lets a one finger move through', () => {
    cleanup = preventPinchZoom();

    const event = new Event('touchmove', { cancelable: true });
    Object.defineProperty(event, 'touches', { value: [{}] });
    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
  });
});

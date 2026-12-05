import { describe, expect, it } from 'vitest';
import { cameraFocusPoint } from './focus-point';

describe('cameraFocusPoint', () => {
  it('maps the center of the preview to the center of the frame', () => {
    expect(cameraFocusPoint({ x: 150, y: 100 }, { x: 300, y: 200 }, { x: 1920, y: 1080 })).toEqual({
      x: 0.5,
      y: 0.5,
    });
  });

  it('accounts for the crop of an object-cover preview', () => {
    const frame = { x: 200, y: 100 };

    expect(cameraFocusPoint({ x: 0, y: 50 }, { x: 100, y: 100 }, frame)).toEqual({
      x: 0.25,
      y: 0.5,
    });
    expect(cameraFocusPoint({ x: 100, y: 50 }, { x: 100, y: 100 }, frame)).toEqual({
      x: 0.75,
      y: 0.5,
    });
  });

  it('clamps taps outside the visible frame', () => {
    expect(cameraFocusPoint({ x: -20, y: 300 }, { x: 100, y: 200 }, { x: 100, y: 200 })).toEqual({
      x: 0,
      y: 1,
    });
  });
});

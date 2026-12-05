import { describe, expect, it } from 'vitest';
import { continuousFocusFallback } from './focus-mode';

describe('continuousFocusFallback', () => {
  it('keeps continuous autofocus when tap to focus is not available', () => {
    expect(continuousFocusFallback(['continuous', 'manual'])).toBe('continuous');
  });

  it('does not switch modes when tap to focus is available', () => {
    expect(continuousFocusFallback(['continuous', 'single-shot'])).toBeNull();
  });

  it('does nothing when the camera exposes no focus modes', () => {
    expect(continuousFocusFallback(undefined)).toBeNull();
    expect(continuousFocusFallback([])).toBeNull();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isSheetEntry, popSheetEntry, pushSheetEntry } from './back-close';

beforeEach(() => {
  window.history.replaceState(null, '');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('back-close history helpers', () => {
  it('marks the pushed entry so the back button can close the sheet', () => {
    pushSheetEntry();
    expect(isSheetEntry(window.history.state)).toBe(true);
  });

  it('only pops when the current entry belongs to the sheet', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);

    popSheetEntry();
    expect(back).not.toHaveBeenCalled();

    pushSheetEntry();
    popSheetEntry();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('ignores foreign history state', () => {
    expect(isSheetEntry(null)).toBe(false);
    expect(isSheetEntry({ page: 'list' })).toBe(false);
  });
});

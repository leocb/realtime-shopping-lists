import { describe, expect, it } from 'vitest';
import { dailyValuePercent } from './nutrition';

describe('dailyValuePercent', () => {
  it('converts a nutrient amount into a rounded daily value percentage', () => {
    expect(dailyValuePercent('sugars', 10)).toBe(20);
    expect(dailyValuePercent('salt', 1.25)).toBe(25);
    expect(dailyValuePercent('energyKcal', 250)).toBe(13);
  });

  it('returns null for unknown nutrients and invalid values', () => {
    expect(dailyValuePercent('caffeine', 30)).toBeNull();
    expect(dailyValuePercent('fat', Number.NaN)).toBeNull();
  });
});

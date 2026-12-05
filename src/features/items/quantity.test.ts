import { describe, expect, it } from 'vitest';
import { stepForUnit } from './quantity';

describe('stepForUnit', () => {
  it('steps liters and kilograms by one decimal place', () => {
    expect(stepForUnit('l')).toBe(0.1);
    expect(stepForUnit('kg')).toBe(0.1);
  });

  it('steps whole units by one', () => {
    expect(stepForUnit('unit')).toBe(1);
    expect(stepForUnit('pack')).toBe(1);
    expect(stepForUnit('ml')).toBe(1);
    expect(stepForUnit('g')).toBe(1);
  });
});

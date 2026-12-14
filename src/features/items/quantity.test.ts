import { describe, expect, it } from 'vitest';
import { stepForUnit, unitFromReceipt } from './quantity';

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

describe('unitFromReceipt', () => {
  it('maps common receipt unit labels', () => {
    expect(unitFromReceipt('UN', 'pack')).toBe('unit');
    expect(unitFromReceipt('kg', 'unit')).toBe('kg');
    expect(unitFromReceipt('lt.', 'unit')).toBe('l');
    expect(unitFromReceipt('pcs', 'pack')).toBe('unit');
  });

  it('falls back when the receipt unit is unknown', () => {
    expect(unitFromReceipt('basket', 'unit')).toBe('unit');
    expect(unitFromReceipt(null, 'dozen')).toBe('dozen');
  });
});

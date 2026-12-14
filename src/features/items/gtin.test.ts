import { describe, expect, it } from 'vitest';
import { findGtin, validGtin } from './gtin';

describe('validGtin', () => {
  it('accepts valid GTIN-8, GTIN-12 and GTIN-13 codes', () => {
    expect(validGtin('96385074')).toBe('96385074');
    expect(validGtin('036000291452')).toBe('036000291452');
    expect(validGtin('4006381333931')).toBe('4006381333931');
  });

  it('rejects wrong lengths, letters and bad check digits', () => {
    expect(validGtin('1234567')).toBeNull();
    expect(validGtin('4006381333932')).toBeNull();
    expect(validGtin('Milk 4006381333931')).toBeNull();
    expect(validGtin(null)).toBeNull();
  });
});

describe('findGtin', () => {
  it('finds a valid code printed next to the receipt name', () => {
    expect(findGtin('Coca-Cola 4006381333931 9.99')).toBe('4006381333931');
    expect(findGtin('Coca-Cola 4006 3813 3393 1')).toBe('4006381333931');
  });

  it('returns null when no printed number is a valid barcode', () => {
    expect(findGtin('Milk 2L')).toBeNull();
    expect(findGtin('Item 12345678')).toBeNull();
  });
});

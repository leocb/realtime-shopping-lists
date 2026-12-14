import { describe, expect, it } from 'vitest';
import { formatCnpj, normalizeCnpj } from './cnpj';

describe('normalizeCnpj', () => {
  it('keeps only a valid 14 digit CNPJ', () => {
    expect(normalizeCnpj('47.508.411/0083-00')).toBe('47508411008300');
    expect(normalizeCnpj('47508411008300')).toBe('47508411008300');
  });

  it('rejects anything that is not 14 digits', () => {
    expect(normalizeCnpj('4750841100830')).toBeNull();
    expect(normalizeCnpj('abc')).toBeNull();
    expect(normalizeCnpj(null)).toBeNull();
  });
});

describe('formatCnpj', () => {
  it('formats a normalized CNPJ', () => {
    expect(formatCnpj('47508411008300')).toBe('47.508.411/0083-00');
  });

  it('returns an empty string without a CNPJ', () => {
    expect(formatCnpj(null)).toBe('');
  });
});

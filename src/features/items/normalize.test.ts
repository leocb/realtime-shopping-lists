import { describe, expect, it } from 'vitest';
import { normalizeName, productDocId } from './normalize';

describe('normalizeName', () => {
  it('folds accents, case and spacing', () => {
    expect(normalizeName('  Café   com Leite ')).toBe('cafe com leite');
    expect(normalizeName('AÇÚCAR')).toBe('acucar');
  });
});

describe('productDocId', () => {
  it('is deterministic and safe for Firestore ids', () => {
    const first = productDocId('list123', 'leite integral');
    const second = productDocId('list123', 'leite integral');
    expect(first).toBe(second);
    expect(first).not.toContain('/');
    expect(first.startsWith('list123_leite-integral_')).toBe(true);
  });

  it('separates different products', () => {
    expect(productDocId('list123', 'leite')).not.toBe(productDocId('list123', 'leite em pó'));
  });
});

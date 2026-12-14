import { describe, expect, it } from 'vitest';
import { normalizeName, placeAliasDocId, placeAliasKey } from './normalize';

describe('normalizeName', () => {
  it('folds accents, case and spacing', () => {
    expect(normalizeName('  Café   com Leite ')).toBe('cafe com leite');
    expect(normalizeName('AÇÚCAR')).toBe('acucar');
  });
});

describe('placeAliasKey', () => {
  it('removes a printed barcode so the name link survives future receipts', () => {
    expect(placeAliasKey('Coca-Cola 4006381333931')).toBe('coca cola');
    expect(placeAliasKey('Coca-Cola 4006 3813 3393 1')).toBe('coca cola');
    expect(placeAliasKey('Coca-Cola')).toBe('coca cola');
  });

  it('keeps names that only contain a plain number', () => {
    expect(placeAliasKey('Leite 2L')).toBe('leite 2l');
  });
});

describe('placeAliasDocId', () => {
  it('is stable and scoped to the list and place', () => {
    const first = placeAliasDocId('list1', 'place1', 'coca cola');
    expect(first).toBe(placeAliasDocId('list1', 'place1', 'coca cola'));
    expect(first).not.toBe(placeAliasDocId('list2', 'place1', 'coca cola'));
    expect(first).not.toBe(placeAliasDocId('list1', 'place2', 'coca cola'));
    expect(first).not.toBe(placeAliasDocId('list1', 'place1', 'refri coca'));
    expect(first.startsWith('list1_place1_alias_coca-cola_')).toBe(true);
  });
});

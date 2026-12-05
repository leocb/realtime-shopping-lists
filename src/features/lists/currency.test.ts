import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { defaultCurrency, formatCurrency } from './currency';
import { sortByLastUsed } from './list-service';
import type { ListCard } from './types';

afterEach(async () => {
  await i18n.changeLanguage('en-US');
});

describe('defaultCurrency', () => {
  it('uses USD for English and BRL for Portuguese', async () => {
    expect(defaultCurrency()).toBe('USD');
    await i18n.changeLanguage('pt-BR');
    expect(defaultCurrency()).toBe('BRL');
  });
});

describe('formatCurrency', () => {
  it('formats using the active locale', () => {
    expect(formatCurrency(12.5, 'USD')).toContain('12.50');
  });
});

describe('sortByLastUsed', () => {
  const card = (id: string, millis: number): ListCard =>
    ({
      list: { id },
      membership: { lastUsedAt: { toMillis: () => millis } },
      place: null,
    }) as unknown as ListCard;

  it('orders newest first and tolerates a missing timestamp', () => {
    const cards = [card('old', 1000), card('none', 0), card('new', 3000), card('middle', 2000)];
    cards[1] = { ...cards[1], membership: { ...cards[1].membership, lastUsedAt: null } };

    expect(sortByLastUsed(cards).map((entry) => entry.list.id)).toEqual([
      'new',
      'middle',
      'old',
      'none',
    ]);
  });
});

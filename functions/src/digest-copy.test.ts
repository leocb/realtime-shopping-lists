import { describe, expect, it } from 'vitest';
import { digestMessage } from './digest-copy';

const event = (action: string, itemName: string, actorName: string) => ({
  action,
  itemName,
  actorName,
});

describe('digestMessage', () => {
  it('uses singular and plural titles in English', () => {
    expect(digestMessage('en-US', 'Mercado', [event('added', 'Milk', 'Clara')]).title).toBe(
      '1 change in Mercado',
    );
    expect(
      digestMessage('en-US', 'Mercado', [
        event('added', 'Milk', 'Clara'),
        event('bought', 'Bread', 'Clara'),
      ]).title,
    ).toBe('2 changes in Mercado');
  });

  it('uses singular and plural titles in Portuguese', () => {
    expect(digestMessage('pt-BR', 'Mercado', [event('added', 'Leite', 'Clara')]).title).toBe(
      '1 mudança em Mercado',
    );
    expect(
      digestMessage('pt-BR', 'Mercado', [
        event('added', 'Leite', 'Clara'),
        event('bought', 'Pão', 'Clara'),
      ]).title,
    ).toBe('2 mudanças em Mercado');
  });

  it('localizes the action and keeps the actor name', () => {
    expect(digestMessage('en-US', 'Mercado', [event('added', 'Milk', 'Clara')]).body).toBe(
      'Clara added Milk',
    );
    expect(digestMessage('pt-BR', 'Mercado', [event('added', 'Leite', 'Clara')]).body).toBe(
      'Clara adicionou Leite',
    );
  });

  it('omits an empty actor and falls back for unknown actions', () => {
    expect(digestMessage('en-US', 'Mercado', [event('mystery', 'Milk', '')]).body).toBe(
      'updated Milk',
    );
  });

  it('shows only the last four events in the body', () => {
    const events = ['a', 'b', 'c', 'd', 'e'].map((name) => event('added', name, 'Clara'));
    expect(digestMessage('en-US', 'Mercado', events).body).toBe(
      'Clara added b, Clara added c, Clara added d, Clara added e',
    );
  });
});

import { describe, expect, it } from 'vitest';
import enUS from './locales/en-US/common.json';
import ptBR from './locales/pt-BR/common.json';

function flatten(value: unknown, prefix = ''): Map<string, string> {
  const result = new Map<string, string>();
  if (typeof value !== 'object' || value === null) return result;

  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === 'string') {
      result.set(path, child);
    } else {
      for (const [nestedPath, nestedValue] of flatten(child, path)) {
        result.set(nestedPath, nestedValue);
      }
    }
  }
  return result;
}

const en = flatten(enUS);
const pt = flatten(ptBR);

describe('locale files', () => {
  it('have identical keys', () => {
    expect([...pt.keys()].sort()).toEqual([...en.keys()].sort());
  });

  it('never use an em dash', () => {
    for (const [key, value] of [...en, ...pt]) {
      expect(value, key).not.toContain('\u2014');
    }
  });

  it('never ship empty strings', () => {
    for (const [key, value] of [...en, ...pt]) {
      expect(value.trim(), key).not.toBe('');
    }
  });
});

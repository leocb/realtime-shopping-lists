import { describe, expect, it } from 'vitest';
import enUSAuth from './locales/en-US/auth.json';
import enUSCommon from './locales/en-US/common.json';
import enUSEmailLink from './locales/en-US/email-link.json';
import enUSErrors from './locales/en-US/errors.json';
import enUSExpenses from './locales/en-US/expenses.json';
import enUSHome from './locales/en-US/home.json';
import enUSItems from './locales/en-US/items.json';
import enUSLists from './locales/en-US/lists.json';
import enUSMembers from './locales/en-US/members.json';
import enUSNotifications from './locales/en-US/notifications.json';
import enUSPlaces from './locales/en-US/places.json';
import enUSScanner from './locales/en-US/scanner.json';
import enUSSettings from './locales/en-US/settings.json';
import ptBRAuth from './locales/pt-BR/auth.json';
import ptBRCommon from './locales/pt-BR/common.json';
import ptBREmailLink from './locales/pt-BR/email-link.json';
import ptBRErrors from './locales/pt-BR/errors.json';
import ptBRExpenses from './locales/pt-BR/expenses.json';
import ptBRHome from './locales/pt-BR/home.json';
import ptBRItems from './locales/pt-BR/items.json';
import ptBRLists from './locales/pt-BR/lists.json';
import ptBRMembers from './locales/pt-BR/members.json';
import ptBRNotifications from './locales/pt-BR/notifications.json';
import ptBRPlaces from './locales/pt-BR/places.json';
import ptBRScanner from './locales/pt-BR/scanner.json';
import ptBRSettings from './locales/pt-BR/settings.json';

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

const files = [
  ['common', flatten(enUSCommon), flatten(ptBRCommon)],
  ['auth', flatten(enUSAuth), flatten(ptBRAuth)],
  ['email-link', flatten(enUSEmailLink), flatten(ptBREmailLink)],
  ['settings', flatten(enUSSettings), flatten(ptBRSettings)],
  ['home', flatten(enUSHome), flatten(ptBRHome)],
  ['items', flatten(enUSItems), flatten(ptBRItems)],
  ['lists', flatten(enUSLists), flatten(ptBRLists)],
  ['members', flatten(enUSMembers), flatten(ptBRMembers)],
  ['notifications', flatten(enUSNotifications), flatten(ptBRNotifications)],
  ['places', flatten(enUSPlaces), flatten(ptBRPlaces)],
  ['scanner', flatten(enUSScanner), flatten(ptBRScanner)],
  ['expenses', flatten(enUSExpenses), flatten(ptBRExpenses)],
  ['errors', flatten(enUSErrors), flatten(ptBRErrors)],
] as const;

describe('locale files', () => {
  it.each(files)('%s has identical keys', (_name, en, pt) => {
    expect([...pt.keys()].sort()).toEqual([...en.keys()].sort());
  });

  it.each(files)('%s never uses an em dash', (_name, en, pt) => {
    for (const [key, value] of [...en, ...pt]) {
      expect(value, `${_name}.${key}`).not.toContain('\u2014');
    }
  });

  it.each(files)('%s never ships empty strings', (_name, en, pt) => {
    for (const [key, value] of [...en, ...pt]) {
      expect(value.trim(), `${_name}.${key}`).not.toBe('');
    }
  });
});

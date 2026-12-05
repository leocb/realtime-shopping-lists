import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enUS from './locales/en-US/common.json';
import ptBR from './locales/pt-BR/common.json';

export const SUPPORTED_LOCALES = ['en-US', 'pt-BR'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en-US';
export const LOCALE_STORAGE_KEY = 'shopping-lists.locale';

export function isLocale(value: string | null | undefined): value is Locale {
  return value === 'en-US' || value === 'pt-BR';
}

export function detectLocale(): Locale {
  const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  if (isLocale(stored)) return stored;

  const candidates = navigator.languages ?? [navigator.language];
  for (const candidate of candidates) {
    if (candidate.toLowerCase().startsWith('pt')) return 'pt-BR';
  }
  return DEFAULT_LOCALE;
}

void i18n.use(initReactI18next).init({
  resources: {
    'en-US': { common: enUS },
    'pt-BR': { common: ptBR },
  },
  lng: detectLocale(),
  fallbackLng: DEFAULT_LOCALE,
  supportedLngs: [...SUPPORTED_LOCALES],
  defaultNS: 'common',
  ns: ['common'],
  interpolation: { escapeValue: false },
  returnNull: false,
});

export async function changeLocale(locale: Locale): Promise<void> {
  await i18n.changeLanguage(locale);
  window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  document.documentElement.lang = locale;
  document.title = i18n.t('app.name');
}

export default i18n;

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { auth } from '../lib/firebase';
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

export const SUPPORTED_LOCALES = ['en-US', 'pt-BR'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en-US';
export const LOCALE_STORAGE_KEY = 'shopping-lists.locale';

const enUS = {
  ...enUSCommon,
  ...enUSAuth,
  ...enUSEmailLink,
  ...enUSSettings,
  ...enUSHome,
  ...enUSItems,
  ...enUSLists,
  ...enUSMembers,
  ...enUSNotifications,
  ...enUSPlaces,
  ...enUSScanner,
  ...enUSExpenses,
  ...enUSErrors,
};
const ptBR = {
  ...ptBRCommon,
  ...ptBRAuth,
  ...ptBREmailLink,
  ...ptBRSettings,
  ...ptBRHome,
  ...ptBRItems,
  ...ptBRLists,
  ...ptBRMembers,
  ...ptBRNotifications,
  ...ptBRPlaces,
  ...ptBRScanner,
  ...ptBRExpenses,
  ...ptBRErrors,
};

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
  if (auth.currentUser) {
    void import('../features/profile/preferences').then(({ persistPreference }) =>
      persistPreference({ locale }),
    );
  }
}

export default i18n;

import { useTranslation } from 'react-i18next';
import { changeLocale, SUPPORTED_LOCALES, type Locale } from '../i18n';

const ENDONYMS: Record<Locale, string> = {
  'en-US': 'English (US)',
  'pt-BR': 'Português (Brasil)',
};

export function LanguageMenu() {
  const { t, i18n } = useTranslation();
  const current = (SUPPORTED_LOCALES as readonly string[]).includes(i18n.language)
    ? (i18n.language as Locale)
    : 'en-US';

  return (
    <select
      value={current}
      onChange={(event) => void changeLocale(event.target.value as Locale)}
      aria-label={t('language.change')}
      title={t('language.label')}
      className="h-11 rounded-2xl border border-line bg-surface-2 px-3 text-sm font-semibold text-ink outline-none transition-colors hover:bg-surface"
    >
      {SUPPORTED_LOCALES.map((locale) => (
        <option key={locale} value={locale}>
          {ENDONYMS[locale]}
        </option>
      ))}
    </select>
  );
}

import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme/theme-context';

const NEXT_THEME = { system: 'light', light: 'dark', dark: 'system' } as const;

export function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();

  const Icon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;

  return (
    <button
      type="button"
      onClick={() => setTheme(NEXT_THEME[theme])}
      aria-label={t('theme.toggle')}
      title={t('theme.toggle')}
      className="grid size-11 place-items-center rounded-2xl border border-line bg-surface text-ink transition-transform duration-200 active:scale-90 hover:bg-surface-2"
    >
      <Icon size={20} aria-hidden />
    </button>
  );
}

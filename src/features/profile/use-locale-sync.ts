import { useEffect } from 'react';
import i18n from '../../i18n';
import { useAuth } from '../auth/auth-context';

export function useLocaleSync(): void {
  const { user, profile } = useAuth();

  useEffect(() => {
    if (!user || !profile || profile.locale) return;
    const locale = i18n.language === 'pt-BR' ? 'pt-BR' : 'en-US';
    void import('./preferences')
      .then(({ persistPreference }) => persistPreference({ locale }))
      .catch(() => undefined);
  }, [user, profile]);
}

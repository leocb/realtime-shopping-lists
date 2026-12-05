import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-context';
import { Avatar } from './Avatar';

export function AccountMenu() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();

  if (!user) return null;

  const name = profile?.displayName || user.displayName || user.email || '';

  return (
    <Link
      to="/settings"
      aria-label={t('nav.settings')}
      title={name}
      className="rounded-full transition-transform active:scale-90"
    >
      <Avatar name={name} photoUrl={profile?.photoUrl ?? null} />
    </Link>
  );
}

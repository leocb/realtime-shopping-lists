import { LogOut, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-context';
import { signOutUser } from '../features/auth/auth-actions';
import { Avatar } from './Avatar';

export function AccountMenu() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const name = profile?.displayName || user.displayName || user.email || '';

  const handleSignOut = async () => {
    await signOutUser();
    navigate('/welcome', { replace: true });
  };

  return (
    <details className="group relative">
      <summary
        className="grid size-11 cursor-pointer list-none place-items-center rounded-full transition-transform active:scale-90 [&::-webkit-details-marker]:hidden"
        title={name}
      >
        <Avatar name={name} photoUrl={profile?.photoUrl ?? null} />
      </summary>

      <div className="absolute right-0 z-20 mt-2 w-52 overflow-hidden rounded-2xl border border-line bg-surface shadow-lg shadow-black/10">
        <p className="truncate px-4 pb-2 pt-3 text-xs font-semibold text-muted">{name}</p>
        <Link
          to="/settings"
          className="flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors hover:bg-surface-2"
        >
          <Settings size={16} aria-hidden />
          {t('nav.settings')}
        </Link>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-tomato transition-colors hover:bg-surface-2"
        >
          <LogOut size={16} aria-hidden />
          {t('auth.signOut')}
        </button>
      </div>
    </details>
  );
}

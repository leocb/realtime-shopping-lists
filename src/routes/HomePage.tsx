import { ClipboardList } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../features/auth/auth-context';
import { useProfileName } from '../features/profile/use-profile-name';

export function HomePage() {
  const { t } = useTranslation();
  const { profile, user } = useAuth();
  const name = useProfileName(profile, user);

  return (
    <section className="flex flex-col gap-6 py-8">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
        {t('home.greeting', { name })}
      </h1>

      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-10 text-center shadow-sm">
        <ClipboardList size={40} className="mx-auto text-accent" aria-hidden />
        <p className="mt-4 text-lg font-bold">{t('home.emptyTitle')}</p>
        <p className="mt-2 text-sm text-muted">{t('home.emptyBody')}</p>
      </div>
    </section>
  );
}

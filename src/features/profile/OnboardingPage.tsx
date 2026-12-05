import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { FullPageLoader } from '../../components/FullPageLoader';
import { useAuth } from '../auth/auth-context';
import { ProfileForm } from './ProfileForm';

export function OnboardingPage() {
  const { t } = useTranslation();
  const { user, profile, profileLoading } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;
  if (profileLoading) return <FullPageLoader />;

  return (
    <section className="mx-auto w-full max-w-lg py-8">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
        {t('auth.onboardingTitle')}
      </h1>
      <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm">
        <ProfileForm user={user} profile={profile} onSaved={() => navigate('/')} />
      </div>
    </section>
  );
}

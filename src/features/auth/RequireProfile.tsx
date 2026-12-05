import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { FullPageLoader } from '../../components/FullPageLoader';
import { useAuth } from './auth-context';
import { hasCompletedProfile } from '../profile/types';

export function RequireProfile({ children }: { children: ReactNode }) {
  const { profile, profileLoading } = useAuth();

  if (profileLoading) return <FullPageLoader />;
  if (!hasCompletedProfile(profile)) return <Navigate to="/onboarding" replace />;
  return children;
}

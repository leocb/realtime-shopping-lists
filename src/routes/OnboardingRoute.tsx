import { RequireAuth } from '../features/auth/RequireAuth';
import { OnboardingPage } from '../features/profile/OnboardingPage';

export function OnboardingRoute() {
  return (
    <RequireAuth>
      <OnboardingPage />
    </RequireAuth>
  );
}

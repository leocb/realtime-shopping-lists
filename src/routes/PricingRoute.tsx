import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireProfile } from '../features/auth/RequireProfile';
import { PricingPage } from '../features/expenses/PricingPage';

export function PricingRoute() {
  return (
    <RequireAuth>
      <RequireProfile>
        <PricingPage />
      </RequireProfile>
    </RequireAuth>
  );
}

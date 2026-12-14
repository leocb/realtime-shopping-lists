import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireProfile } from '../features/auth/RequireProfile';
import { KnownItemsPage } from '../features/expenses/KnownItemsPage';

export function KnownItemsRoute() {
  return (
    <RequireAuth>
      <RequireProfile>
        <KnownItemsPage />
      </RequireProfile>
    </RequireAuth>
  );
}

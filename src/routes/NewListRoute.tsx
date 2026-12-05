import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireProfile } from '../features/auth/RequireProfile';
import { NewListPage } from '../features/lists/NewListPage';

export function NewListRoute() {
  return (
    <RequireAuth>
      <RequireProfile>
        <NewListPage />
      </RequireProfile>
    </RequireAuth>
  );
}

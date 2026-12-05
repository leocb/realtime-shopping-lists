import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireProfile } from '../features/auth/RequireProfile';
import { ListPage } from '../features/lists/ListPage';

export function ListRoute() {
  return (
    <RequireAuth>
      <RequireProfile>
        <ListPage />
      </RequireProfile>
    </RequireAuth>
  );
}

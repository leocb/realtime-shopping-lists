import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireProfile } from '../features/auth/RequireProfile';
import { ListSettingsPage } from '../features/lists/ListSettingsPage';

export function ListSettingsRoute() {
  return (
    <RequireAuth>
      <RequireProfile>
        <ListSettingsPage />
      </RequireProfile>
    </RequireAuth>
  );
}

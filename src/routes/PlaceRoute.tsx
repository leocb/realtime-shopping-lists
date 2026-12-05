import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireProfile } from '../features/auth/RequireProfile';
import { PlaceSettingsPage } from '../features/places/PlaceSettingsPage';

export function PlaceRoute() {
  return (
    <RequireAuth>
      <RequireProfile>
        <PlaceSettingsPage />
      </RequireProfile>
    </RequireAuth>
  );
}

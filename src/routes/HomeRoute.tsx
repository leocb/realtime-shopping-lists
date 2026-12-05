import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireProfile } from '../features/auth/RequireProfile';
import { HomePage } from '../features/lists/HomePage';

export function HomeRoute() {
  return (
    <RequireAuth>
      <RequireProfile>
        <HomePage />
      </RequireProfile>
    </RequireAuth>
  );
}

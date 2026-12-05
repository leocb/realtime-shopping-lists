import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireProfile } from '../features/auth/RequireProfile';
import { MembersPage } from '../features/members/MembersPage';

export function MembersRoute() {
  return (
    <RequireAuth>
      <RequireProfile>
        <MembersPage />
      </RequireProfile>
    </RequireAuth>
  );
}

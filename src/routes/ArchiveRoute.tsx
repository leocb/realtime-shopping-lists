import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireProfile } from '../features/auth/RequireProfile';
import { ArchivePage } from '../features/lists/ArchivePage';

export function ArchiveRoute() {
  return (
    <RequireAuth>
      <RequireProfile>
        <ArchivePage />
      </RequireProfile>
    </RequireAuth>
  );
}

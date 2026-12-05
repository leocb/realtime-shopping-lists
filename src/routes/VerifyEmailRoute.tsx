import { RequireAuth } from '../features/auth/RequireAuth';
import { VerifyEmailPage } from '../features/auth/VerifyEmailPage';

export function VerifyEmailRoute() {
  return (
    <RequireAuth>
      <VerifyEmailPage />
    </RequireAuth>
  );
}

import { RequireAuth } from '../features/auth/RequireAuth';
import { RequireProfile } from '../features/auth/RequireProfile';
import { ExpensesPage } from '../features/expenses/ExpensesPage';

export function ExpensesRoute() {
  return (
    <RequireAuth>
      <RequireProfile>
        <ExpensesPage />
      </RequireProfile>
    </RequireAuth>
  );
}

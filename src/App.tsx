import { RouterProvider } from 'react-router-dom';
import { ToastProvider } from './components/toast/ToastProvider';
import { AuthProvider } from './features/auth/AuthProvider';
import { router } from './routes/router';
import { ThemeProvider } from './theme/ThemeProvider';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

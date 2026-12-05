import { createBrowserRouter } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { FullPageLoader } from '../components/FullPageLoader';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    hydrateFallbackElement: <FullPageLoader />,
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import('./HomeRoute')).HomeRoute }),
      },
      {
        path: 'welcome',
        lazy: async () => ({
          Component: (await import('../features/auth/WelcomePage')).WelcomePage,
        }),
      },
      {
        path: 'onboarding',
        lazy: async () => ({ Component: (await import('./OnboardingRoute')).OnboardingRoute }),
      },
      {
        path: 'verify-email',
        lazy: async () => ({
          Component: (await import('./VerifyEmailRoute')).VerifyEmailRoute,
        }),
      },
      {
        path: 'settings',
        lazy: async () => ({ Component: (await import('./SettingsRoute')).SettingsRoute }),
      },
      {
        path: 'email-link',
        lazy: async () => ({
          Component: (await import('../features/auth/EmailLinkPage')).EmailLinkPage,
        }),
      },
      {
        path: 'reset',
        lazy: async () => ({
          Component: (await import('../features/auth/ResetPasswordPage')).ResetPasswordPage,
        }),
      },
      {
        path: '*',
        lazy: async () => ({ Component: (await import('./NotFoundPage')).NotFoundPage }),
      },
    ],
  },
]);

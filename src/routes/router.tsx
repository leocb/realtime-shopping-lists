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
        path: 'settings',
        lazy: async () => ({ Component: (await import('./SettingsRoute')).SettingsRoute }),
      },
      {
        path: 'archive',
        lazy: async () => ({ Component: (await import('./ArchiveRoute')).ArchiveRoute }),
      },
      {
        path: 'lists/new',
        lazy: async () => ({ Component: (await import('./NewListRoute')).NewListRoute }),
      },
      {
        path: 'lists/:listId',
        lazy: async () => ({ Component: (await import('./ListRoute')).ListRoute }),
      },
      {
        path: 'lists/:listId/settings',
        lazy: async () => ({ Component: (await import('./ListSettingsRoute')).ListSettingsRoute }),
      },
      {
        path: 'lists/:listId/members',
        lazy: async () => ({ Component: (await import('./MembersRoute')).MembersRoute }),
      },
      {
        path: 'lists/:listId/pricing',
        lazy: async () => ({ Component: (await import('./PricingRoute')).PricingRoute }),
      },
      {
        path: 'lists/:listId/expenses',
        lazy: async () => ({ Component: (await import('./ExpensesRoute')).ExpensesRoute }),
      },
      {
        path: 'lists/:listId/known-items',
        lazy: async () => ({ Component: (await import('./KnownItemsRoute')).KnownItemsRoute }),
      },
      {
        path: 'join/:token',
        lazy: async () => ({ Component: (await import('../features/members/JoinPage')).JoinPage }),
      },

      {
        path: '*',
        lazy: async () => ({ Component: (await import('./NotFoundPage')).NotFoundPage }),
      },
    ],
  },
]);

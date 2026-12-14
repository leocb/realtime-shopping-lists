import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import i18n from './i18n';
import { applyUpdateOnNextNavigation } from './lib/apply-update-on-navigation';
import { preventPinchZoom } from './lib/prevent-pinch-zoom';
import { watchServiceWorkerUpdate } from './lib/service-worker-update';
import { router } from './routes/router';
import { applyInitialTheme } from './theme/theme-context';
import './styles/index.css';

applyInitialTheme();
preventPinchZoom();
applyUpdateOnNextNavigation(router, watchServiceWorkerUpdate(), () => window.location.reload());
document.documentElement.lang = i18n.language;
document.title = i18n.t('app.name');

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

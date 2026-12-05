import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import i18n from './i18n';
import { preventPinchZoom } from './lib/prevent-pinch-zoom';
import { applyInitialTheme } from './theme/theme-context';
import './styles/index.css';

applyInitialTheme();
preventPinchZoom();
document.documentElement.lang = i18n.language;
document.title = i18n.t('app.name');

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

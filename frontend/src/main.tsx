import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import App from '@/app/App.tsx';
import i18n, { i18nReady } from '@/i18n';
import './styles/index.css';
import { startSentry } from '@/app/lib/sentry';

// Error reports, only when VITE_SENTRY_DSN is set (the SDK loads on its own;
// the page never waits for it).
void startSentry().catch(() => undefined);

// Urdu readers: wait for the Urdu chunk so the first paint isn't English.
void i18nReady.then(() => {
  createRoot(document.getElementById('root')!).render(
    <I18nextProvider i18n={i18n}>
      <App />
    </I18nextProvider>
  );
});

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './design/design.css';
import { App } from './app.jsx';
import { LanguageProvider } from './language/language-context.jsx';
import { applyTheme, loadTheme } from './theme/theme.js';

// Before the first paint of the app, so a chosen theme does not flash.
applyTheme(loadTheme());
try {
  const still = JSON.parse(window.localStorage.getItem('kashif-prefs'))?.reduceMotion;
  document.documentElement.toggleAttribute('data-still', Boolean(still));
} catch {
  // Without saved preferences the device setting still applies.
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>,
);

import '@fontsource-variable/plus-jakarta-sans/wght.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css';
import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { StoreProvider, useApp } from './lib/store';
import './styles.css';

function Crash() {
  const { t } = useApp();
  return <div className="p-10 text-center"><p className="text-lg font-semibold mb-4">{t('err.crash')}</p><button type="button" className="btn btn-main" onClick={() => { location.hash = '#dashboard'; location.reload(); }}>{t('nav.dashboard')}</button></div>;
}
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() { return this.state.failed ? <Crash /> : this.props.children; }
}
createRoot(document.getElementById('root')!).render(<StrictMode><StoreProvider><Guard><App /></Guard></StoreProvider></StrictMode>);

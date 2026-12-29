import { useSyncExternalStore } from 'react';

export type Route = 'home' | 'login' | 'register' | 'forgot' | 'dashboard' | 'money' | 'incoming' | 'outgoing' | 'calendar' | 'simulator' | 'compare' | 'reports' | 'import' | 'profile' | 'settings';
export const APP_ROUTES: Route[] = ['dashboard', 'money', 'incoming', 'outgoing', 'calendar', 'simulator', 'compare', 'reports', 'import', 'profile', 'settings'];
const ALL: Route[] = ['home', 'login', 'register', 'forgot', ...APP_ROUTES];

/** Hash routes work from any static host and from a file opened without internet. */
const PUBLIC: Partial<Record<Route, string>> = { settings: 'preferences' };
const current = (): Route => {
  const name = location.hash.replace(/^#\/?/, '');
  const r = (name === 'preferences' ? 'settings' : name) as Route;
  return ALL.includes(r) ? r : 'home';
};
const subscribe = (cb: () => void) => { addEventListener('hashchange', cb); return () => removeEventListener('hashchange', cb); };
export const useRoute = () => useSyncExternalStore(subscribe, current);
export const go = (r: Route) => { location.hash = r === 'home' ? '' : PUBLIC[r] ?? r; scrollTo(0, 0); };
export const href = (r: Route) => (r === 'home' ? '#' : `#${PUBLIC[r] ?? r}`);

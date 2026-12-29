import { Check } from 'lucide-react';
import { useEffect, type ComponentType } from 'react';
import { APP_ROUTES, go, useRoute, type Route } from './lib/router';
import { isBlank, useApp } from './lib/store';
import { AuthPage } from './pages/auth';
import { CalendarPage } from './pages/calendar';
import { IncomingPage, OutgoingPage } from './pages/cheques';
import { ComparePage } from './pages/compare';
import { DashboardPage } from './pages/dashboard';
import { HomePage } from './pages/home';
import { ImportPage } from './pages/import';
import { MoneyPage } from './pages/money';
import { ProfilePage } from './pages/profile';
import { ReportsPage } from './pages/reports';
import { SettingsPage } from './pages/settings';
import { SimulatorPage } from './pages/simulator';
import { StartPanel } from './pages/start';
import { TourBar } from './tour/tour';
import { Modals } from './ui/forms';
import { Shell } from './ui/shell';

const PAGES: Partial<Record<Route, ComponentType>> = {
  dashboard: DashboardPage, money: MoneyPage, incoming: IncomingPage, outgoing: OutgoingPage, calendar: CalendarPage, simulator: SimulatorPage,
  compare: ComparePage, reports: ReportsPage, import: ImportPage, profile: ProfilePage, settings: SettingsPage,
};
const NEEDS_NUMBERS: Route[] = ['dashboard', 'simulator', 'compare', 'reports'];

function Toast() {
  const { toast, setToast, t } = useApp();
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]); // eslint-disable-line
  if (!toast) return null;
  return (
    <div role="status" className="fixed z-50 top-22 inset-x-0 mx-auto w-fit flex items-center gap-3 bg-navy text-white rounded-full ps-5 pe-3 py-2 text-sm font-semibold shadow-xl border border-white/15">
      <Check size={17} className="text-mint" aria-hidden />{toast.text}
      {toast.undo && <button type="button" className="px-3 py-1.5 rounded-full text-mint hover:bg-white/10" onClick={toast.undo}>{t('btn.undo')}</button>}
    </div>
  );
}

export function App() {
  const route = useRoute();
  const { user, data } = useApp();
  const inApp = APP_ROUTES.includes(route);
  useEffect(() => { if (inApp && !user) go('login'); }, [inApp, user]);
  if (route === 'home') return <HomePage />;
  if (!inApp || !user) return <AuthPage mode={inApp ? 'login' : (route as 'login' | 'register' | 'forgot')} />;
  const Page = PAGES[route]!;
  return (
    <>
      <Shell>{isBlank(data) && NEEDS_NUMBERS.includes(route) ? <StartPanel /> : <Page key={route} />}</Shell>
      <TourBar /><Modals /><Toast />
    </>
  );
}

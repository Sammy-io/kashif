import { forecast, say, type Key } from '@kashif/core';
import { ArrowDownToLine, ArrowUpFromLine, CalendarDays, FileSpreadsheet, FileText, GitCompareArrows, Globe, LayoutGrid, LogOut, Menu, Moon, Play, Settings, SlidersHorizontal, Store, Sun, Waves, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { go, href, useRoute, type Route } from '../lib/router';
import { useApp } from '../lib/store';
import { startTour } from '../tour/tour';
import { RiskBadge } from './basics';
import { Logo } from './logo';

const ITEM: Record<string, LucideIcon> = {
  dashboard: LayoutGrid, money: Waves, incoming: ArrowDownToLine, outgoing: ArrowUpFromLine, calendar: CalendarDays,
  simulator: SlidersHorizontal, compare: GitCompareArrows, reports: FileText, import: FileSpreadsheet, profile: Store, settings: Settings,
};
const GROUPS: { title?: Key; routes: Route[] }[] = [
  { routes: ['dashboard'] },
  { title: 'nav.g.decide', routes: ['simulator', 'compare', 'reports'] },
  { title: 'nav.g.records', routes: ['money', 'incoming', 'outgoing', 'calendar', 'import'] },
  { title: 'nav.g.account', routes: ['profile', 'settings'] },
];

/** The two-word language pill from the reference. */
export function LangPill({ light }: { light?: boolean }) {
  const { lang, setLang } = useApp();
  const item = (on: boolean) => (on ? (light ? 'text-mint' : 'text-link') : light ? 'text-white/75' : 'text-muted');
  return (
    <button type="button" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
      className={`inline-flex items-center gap-2 min-h-11 px-4 rounded-full text-sm font-semibold ${light ? 'bg-navy/45 text-white border border-white/20 hover:bg-navy/70' : 'border border-line bg-surface hover:bg-sunken'}`}>
      <Globe size={17} aria-hidden /><span className={item(lang === 'en')} lang="en">EN</span><span className="opacity-30" aria-hidden>|</span><span className={item(lang === 'ar')} lang="ar">العربية</span>
    </button>
  );
}

function Nav({ onPick }: { onPick?: () => void }) {
  const { t, signOut, tour, data } = useApp();
  const app = useApp();
  const route = useRoute();
  return (
    <div className="relative h-full flex flex-col text-white bg-navy overflow-hidden">
      {/* The green corner sweep from the reference */}
      <svg className="absolute bottom-0 inset-x-0 w-full h-56 rtl:-scale-x-100 pointer-events-none" viewBox="0 0 260 220" preserveAspectRatio="none" aria-hidden>
        <path d="M0 70Q70 170 260 200V220H0Z" fill="#0b6b5d" opacity=".55" /><path d="M0 130Q90 190 200 220H0Z" fill="#0f8a6c" opacity=".7" />
      </svg>
      <a href={href('home')} className="px-6 pt-6 pb-5 relative"><Logo light /></a>
      <nav className="relative flex-1 overflow-y-auto px-3 pb-3">
        {GROUPS.map((g, i) => (
          <div key={i} className="mb-3">
            {g.title && <p className="px-3 mb-1 text-[13px] text-white/55">{t(g.title)}</p>}
            {g.routes.map((r) => {
              const Icon = ITEM[r]!;
              const on = r === route;
              return (
                <a key={r} href={href(r)} onClick={onPick} aria-current={on ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 min-h-11 rounded-2xl text-[15px] ${on ? 'bg-white/12 font-semibold text-white' : 'text-white/78 hover:bg-white/6 hover:text-white'}`}>
                  <Icon size={19} aria-hidden className={on ? 'text-mint' : ''} />{t(`nav.${r}` as Key)}
                </a>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="relative p-3 space-y-1">
        {data.business.isDemo && tour === null && <button type="button" onClick={() => { startTour(app); onPick?.(); }} className="btn w-full bg-mint text-navy hover:bg-white"><Play size={16} aria-hidden />{t('tour.t')}</button>}
        <button type="button" onClick={() => { signOut(); go('home'); }} className="btn w-full text-white/85 hover:bg-white/10"><LogOut size={16} aria-hidden className="rtl:-scale-x-100" />{t('nav.signout')}</button>
      </div>
    </div>
  );
}

const TABS: { r: Route; k: Key }[] = [{ r: 'dashboard', k: 'nav.short.dashboard' }, { r: 'money', k: 'nav.short.money' }, { r: 'simulator', k: 'nav.short.simulator' }, { r: 'calendar', k: 'nav.cheques' }];

export function Shell({ children }: { children: ReactNode }) {
  const { t, lang, theme, setTheme, data, kept } = useApp();
  const route = useRoute();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [route]);
  const name = say(data.business.name, lang);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="hidden lg:block sticky top-0 h-dvh"><Nav /></aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 bg-navy/60" aria-label={t('btn.close')} onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 start-0 w-72 max-w-[85vw]"><Nav onPick={() => setOpen(false)} />
            <button type="button" className="absolute top-5 end-3 p-2.5 text-white" onClick={() => setOpen(false)} aria-label={t('btn.close')}><X size={22} /></button></div>
        </div>
      )}
      <div className="min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur border-b border-line">
          <div className="flex items-center gap-2 sm:gap-3 px-4 lg:px-8 min-h-18">
            <button type="button" className="lg:hidden p-2.5 -ms-2" onClick={() => setOpen(true)} aria-label={t('nav.menu')}><Menu size={22} /></button>
            <div className="min-w-0 flex-1">
              <p className="font-bold truncate">{name || t('nav.profile')}</p>
              <p className="text-[13px] text-muted truncate">{data.business.isDemo ? t('demo.badge') : say(data.business.city, lang)}</p>
            </div>
            <span className="hidden md:block"><RiskBadge risk={forecast(data).risk} /></span>
            <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="size-11 shrink-0 grid place-items-center rounded-full border border-line bg-surface hover:bg-sunken" aria-label={t(theme === 'dark' ? 'theme.light' : 'theme.dark')}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
            <LangPill />
          </div>
          {!kept && <p role="alert" className="bg-warn-bg text-warn text-sm font-semibold px-4 lg:px-8 py-2">{t('err.storage')}</p>}
        </header>
        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 lg:px-8 py-6 pb-28">{children}
          <p className="text-[13px] text-muted mt-10 max-w-3xl">{t('disclaimer')}</p>
        </main>
      </div>
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-surface border-t border-line grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {TABS.map(({ r, k }) => { const Icon = ITEM[r]!; const on = r === route; return (
          <a key={r} href={href(r)} aria-current={on ? 'page' : undefined} className={`flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[12px] font-semibold ${on ? 'text-link' : 'text-muted'}`}><Icon size={21} aria-hidden />{t(k)}</a>); })}
        <button type="button" onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[12px] font-semibold text-muted"><Menu size={21} aria-hidden />{t('nav.more')}</button>
      </nav>
    </div>
  );
}

import { forecast, type Key, type Vars } from '@kashif/core';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { go, useRoute, type Route } from '../lib/router';
import { useApp, type Store } from '../lib/store';

const STEPS: Route[] = ['dashboard', 'simulator', 'simulator', 'compare', 'simulator', 'reports'];
const find = (s: Store, id: string) => s.data.scenarios.find((x) => x.id === id);

/** Sets the app up for a step, so the story never depends on what was clicked before. */
function show(s: Store, step: number) {
  s.setExtras([]);
  if (step === 1 || step === 2) s.openScenario(find(s, 's_oven_now')!);
  if (step === 3) s.setPicks({ a: { type: 'scenario', id: 's_oven_now' }, b: { type: 'scenario', id: 's_oven_parts' } });
  if (step === 4) s.openScenario(find(s, 's_bounce')!);
  s.setTour(step);
  go(STEPS[step]!);
}
export function startTour(s: Store) {
  const intact = ['s_oven_now', 's_oven_parts', 's_bounce'].every((id) => find(s, id));
  if (!s.data.business.isDemo || !intact) s.loadDemo();
  s.setExtras([]); s.setTour(0); go('dashboard');
}

export function TourBar() {
  const s = useApp();
  const { tour, setTour, t, data } = s;
  const route = useRoute();
  useEffect(() => {
    if (tour === 2) document.getElementById('alternatives')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [tour, route]);
  if (tour === null) return null;
  const oven = find(s, 's_oven_now');
  if (!oven) return null;
  const r = forecast(data, [oven.decision]);
  const vars: Vars = { limit: data.business.safety, price: oven.decision.kind === 'equipment' ? oven.decision.price : 0, date: r.lowest.date, low: r.lowest.balance };
  const last = tour === STEPS.length - 1;
  return (
    <aside aria-label={t('tour.t')} className="fixed z-30 bottom-18 lg:bottom-5 inset-x-3 lg:start-[276px] lg:end-4 lg:flex lg:items-center lg:gap-6 bg-navy text-white rounded-3xl p-4 lg:py-3 lg:ps-6 border border-white/15 shadow-2xl">
      <div className="flex items-start gap-3 flex-1">
        <p className="flex-1 text-[15px] sm:text-base font-semibold leading-relaxed" aria-live="polite">{t(`tour.${tour + 1}` as Key, vars)}</p>
        <button type="button" onClick={() => setTour(null)} aria-label={t('btn.close')} className="p-2 -m-1 text-white/70 hover:text-white"><X size={18} /></button>
      </div>
      <div className="flex items-center justify-between gap-5 mt-3 lg:mt-0">
        <span className="flex gap-1.5" aria-label={`${tour + 1}/${STEPS.length}`}>{STEPS.map((_, i) => <i key={i} className={`h-1.5 rounded-full ${i === tour ? 'w-6 bg-mint' : 'w-1.5 bg-white/30'}`} />)}</span>
        <span className="flex gap-2">
          {tour > 0 && <button type="button" className="btn text-white hover:bg-white/10" onClick={() => show(s, tour - 1)}>{t('btn.back')}</button>}
          <button type="button" className="btn bg-mint text-navy hover:bg-white" onClick={() => (last ? setTour(null) : show(s, tour + 1))}>{t(last ? 'tour.end' : 'btn.next')}</button>
        </span>
      </div>
    </aside>
  );
}

import { compareResults, demoData, forecast, todayISO, type Key } from '@kashif/core';
import { CalendarDays, ChartSpline, FileText, LockKeyhole, type LucideIcon } from 'lucide-react';
import { useMemo } from 'react';
import { MonthColumns } from '../charts/months';
import { go, href } from '../lib/router';
import { useApp } from '../lib/store';
import { AmmanScene } from '../ui/amman';
import { Money, RiskBadge } from '../ui/basics';
import { Logo } from '../ui/logo';
import { LangPill } from '../ui/shell';

/** The preview figures come from the real calculation on the demo bakery. */
export function HomePage() {
  const { t, enterDemo, lang } = useApp();
  const demo = useMemo(() => {
    const d = demoData(todayISO());
    const run = (id: string) => forecast(d, [d.scenarios.find((s) => s.id === id)!.decision]);
    return { d, none: forecast(d), now: run('s_oven_now'), parts: run('s_oven_parts') };
  }, []);
  const open = (to: 'dashboard' | 'simulator') => { enterDemo(); go(to); };
  const features: [LucideIcon, Key, Key][] = [[ChartSpline, 'land.f1.t', 'land.f1.d'], [CalendarDays, 'land.f2.t', 'land.f2.d'], [FileText, 'land.f3.t', 'land.f3.d'], [LockKeyhole, 'land.f4.t', 'land.f4.d']];
  const cmp = compareResults(demo.now, demo.parts);
  return (
    <div className="overflow-x-clip">
      <header className="relative bg-[#071c2a] text-white">
        <AmmanScene />
        <div className="relative max-w-[1320px] mx-auto px-4 sm:px-8 pt-5 pb-10 min-h-[600px] lg:min-h-[min(780px,88dvh)] flex flex-col">
          <div className="flex items-center justify-between gap-3">
            <Logo light height={54} />
            <div className="flex gap-2"><LangPill light /><a href={href('login')} className="btn hidden sm:inline-flex text-white hover:bg-white/10">{t('land.signin')}</a></div>
          </div>
          <div className="flex-1 flex items-center py-12">
            <div className="max-w-xl">
              <h1 className="text-4xl sm:text-5xl xl:text-6xl font-bold leading-[1.2]">{t('tagline')}</h1>
              <p className="text-xl text-mint font-semibold mt-4" lang={lang === 'ar' ? 'en' : 'ar'} dir={lang === 'ar' ? 'ltr' : 'rtl'} style={{ textAlign: lang === 'ar' ? 'right' : 'left' }}>
                {lang === 'ar' ? 'Know the Impact Before You Commit.' : 'اكشف أثر قرارك قبل ما تدفع.'}
              </p>
              <p className="text-lg text-white/85 mt-5 max-w-lg">{t('land.lead')}</p>
              <div className="flex flex-wrap gap-3 mt-8">
                <button type="button" className="btn bg-mint text-navy hover:bg-white !min-h-12 !px-6 text-base" onClick={() => open('simulator')}>{t('land.demo')}</button>
                <button type="button" className="btn border border-white/40 text-white hover:bg-white/10 !min-h-12 !px-6 text-base" onClick={() => open('dashboard')}>{t('land.explore')}</button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 lg:py-24 grid lg:grid-cols-[1fr_1.3fr] gap-8 lg:gap-16">
        <h2 className="text-3xl lg:text-4xl font-bold leading-snug">{t('land.problem.t')}</h2>
        <div className="space-y-5 text-lg text-muted max-w-2xl"><p>{t('land.problem.1')}</p><p>{t('land.problem.2')}</p><p>{t('land.problem.3')}</p></div>
      </section>

      <section className="bg-surface border-y border-line"><div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 lg:py-20">
        <h2 className="text-3xl font-bold mb-10">{t('land.how.t')}</h2>
        <ol className="grid md:grid-cols-3 gap-10">
          {[1, 2, 3].map((n) => <li key={n}><span className="num grid place-items-center size-10 rounded-full bg-primary text-white font-bold mb-4">{n}</span><h3 className="text-xl font-bold mb-2">{t(`land.how.${n}.t` as Key)}</h3><p className="text-muted">{t(`land.how.${n}.d` as Key)}</p></li>)}
        </ol>
      </div></section>

      <section className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 lg:py-24">
        <h2 className="text-3xl font-bold mb-8">{t('land.preview.t')}</h2>
        <div className="grid xl:grid-cols-[1.6fr_1fr] gap-5">
          <div className="panel p-5 sm:p-7 min-w-0"><h3 className="font-bold text-lg mb-4">{t('dash.months')}</h3><MonthColumns result={demo.none} /></div>
          <div className="panel p-5 sm:p-7"><h3 className="font-bold text-lg mb-1">{t('nav.compare')}</h3>
            <p className="text-muted mb-4">{t('cmp.sub')}</p>
            {([['now', demo.now], ['parts', demo.parts]] as const).map(([k, x]) => (
              <div key={k} className={`rounded-2xl p-4 mb-3 border ${cmp.winner === (k === 'now' ? 'a' : 'b') ? 'border-good bg-good-bg' : 'border-line'}`}>
                <div className="flex justify-between gap-2 items-center"><b>{t(`land.try.${k}`)}</b><RiskBadge risk={x.risk} /></div>
                <p className="text-sm mt-2">{t('m.lowest')}: <b><Money v={x.lowest.balance} d={0} /></b></p>
              </div>
            ))}
            <button type="button" className="btn btn-main w-full mt-1" onClick={() => { enterDemo(true); go('compare'); }}>{t('qa.compare')}</button>
          </div>
        </div>
      </section>

      <section className="bg-surface border-y border-line"><div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 lg:py-20 grid lg:grid-cols-[1fr_1.6fr] gap-10">
        <h2 className="text-3xl font-bold leading-snug">{t('land.feat.t')}</h2>
        <dl className="grid sm:grid-cols-2 gap-x-12 gap-y-10">{features.map(([Icon, a, b]) => <div key={a}><dt className="font-bold text-lg"><Icon size={28} strokeWidth={1.6} className="text-teal mb-3" aria-hidden />{t(a)}</dt><dd className="text-muted mt-1.5">{t(b)}</dd></div>)}</dl>
      </div></section>

      <section className="bg-navy text-white"><div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-16 flex flex-wrap items-center justify-between gap-6">
        <div><h2 className="text-3xl font-bold">{t('land.end.t')}</h2><p className="text-white/80 mt-2">{t('land.end.d')}</p></div>
        <button type="button" className="btn bg-mint text-navy hover:bg-white !min-h-12 !px-6 text-base" onClick={() => open('simulator')}>{t('land.demo')}</button>
      </div></section>
      <footer className="bg-navy text-white/75 border-t border-white/15"><div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-10 grid md:grid-cols-[auto_1fr] gap-8 text-sm">
        <Logo light height={44} /><div className="max-w-3xl space-y-2"><p>{t('disclaimer')}</p><p>{t('demo.note')}</p><p>{t('land.foot.by')}</p></div>
      </div></footer>
    </div>
  );
}

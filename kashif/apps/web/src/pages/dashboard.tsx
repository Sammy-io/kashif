import { actualCash, buildAlerts, chequeView, forecast, summarise, todayISO, type Alert, type Key } from '@kashif/core';
import { ArrowDownToLine, ArrowUpFromLine, ChevronRight, CircleAlert, FileText, GitCompareArrows, Info, Plus, ShieldCheck, SlidersHorizontal, TriangleAlert, Wallet, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { CashChart } from '../charts/cash-chart';
import { MonthColumns, MonthTable } from '../charts/months';
import { go, href } from '../lib/router';
import { useApp } from '../lib/store';
import { Money, RiskIcon, Say, riskClass } from '../ui/basics';

function Stat({ icon: Icon, label, value, note }: { icon: LucideIcon; label: string; value: number; note: string }) {
  return (
    <div className="panel p-4 sm:p-5">
      <span className="grid place-items-center size-10 rounded-2xl bg-info-bg text-link mb-3"><Icon size={20} aria-hidden /></span>
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="text-2xl font-bold mt-0.5"><Money v={value} d={0} /></p>
      <p className="text-[13px] text-muted mt-1">{note}</p>
    </div>
  );
}

const LEVEL = { red: { icon: TriangleAlert, cls: 'text-bad bg-bad-bg' }, amber: { icon: CircleAlert, cls: 'text-warn bg-warn-bg' }, info: { icon: Info, cls: 'text-link bg-info-bg' } };
function AlertItem({ a }: { a: Alert }) {
  const { t } = useApp();
  const { icon: Icon, cls } = LEVEL[a.level];
  const k = (s: string) => `alert.${a.type}.${s}` as Key;
  return (
    <li className="border-t border-line first:border-0">
      <details className="group">
        <summary className="flex items-start gap-3 py-3.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden rounded-xl">
          <span className={`grid place-items-center size-9 shrink-0 rounded-xl ${cls}`} title={t(`level.${a.level}`)}><Icon size={18} aria-label={t(`level.${a.level}`)} /></span>
          <span className="flex-1 min-w-0"><span className="block font-semibold leading-snug">{t(k('what'), a.vars)}</span><span className="block text-sm text-muted num">{t(k('when'), a.vars)}</span></span>
          <ChevronRight size={18} aria-hidden className="mt-1 text-muted rtl:-scale-x-100 transition-transform group-open:rotate-90 rtl:group-open:-rotate-90" />
        </summary>
        <div className="ps-12 pb-4 text-sm space-y-1.5"><p>{t(k('why'), a.vars)}</p><p className="font-semibold">{t(k('do'), a.vars)}</p>
          <a className="inline-block font-bold text-link py-1" href={href(a.route)}>{t(`nav.${a.route}` as Key)}</a></div>
      </details>
    </li>
  );
}
const Head = ({ title, children }: { title: string; children?: ReactNode }) => <div className="flex items-center justify-between gap-3 mb-3"><h2 className="font-bold text-lg">{title}</h2>{children}</div>;

export function DashboardPage() {
  const app = useApp();
  const { t, data, now, setModal } = app;
  const [all, setAll] = useState(false);
  const [table, setTable] = useState(false);
  const r = forecast(data);
  const s = summarise(r, now);
  const cash = actualCash(data, now);
  const alerts = buildAlerts(data, todayISO());
  const say = r.firstBreach ? 'dash.bad' : r.risk === 'watch' ? 'dash.watch' : 'dash.safe';
  const upcoming = data.cheques.filter((c) => ['soon', 'pending'].includes(chequeView(c, now))).sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 5);
  const actions: [LucideIcon, Key, () => void][] = [
    [SlidersHorizontal, 'qa.scenario', () => go('simulator')],
    [GitCompareArrows, 'qa.compare', () => go('compare')],
    [Plus, 'qa.txn', () => setModal({ type: 'txn', dir: 'out' })],
    [ArrowDownToLine, 'qa.chin', () => setModal({ type: 'cheque', dir: 'in' })],
    [ArrowUpFromLine, 'qa.chout', () => setModal({ type: 'cheque', dir: 'out' })],
    [FileText, 'qa.report', () => go('reports')],
  ];
  return (
    <>
      <h1 className="page-title mb-4">{t('dash.title')}</h1>
      <div className={`rounded-3xl p-4 sm:px-6 sm:py-5 flex items-center gap-3.5 mb-5 ${riskClass(r.risk)}`}><RiskIcon risk={r.risk} size={28} />
        <p className="text-lg sm:text-xl font-bold leading-snug text-ink">{t(say, { date: (r.firstBreach ?? r.lowest).date, amount: (r.firstBreach ?? r.lowest).balance, short: r.firstBreach?.short ?? 0 })}</p></div>

      <div className="grid grid-cols-2 lg:grid-cols-[1.5fr_repeat(4,1fr)] gap-3 sm:gap-4 mb-5">
        <div className="relative overflow-hidden rounded-3xl bg-navy text-white p-5 col-span-2 lg:col-span-1">
          <svg className="absolute bottom-0 end-0 w-52 rtl:-scale-x-100 pointer-events-none" viewBox="0 0 200 110" aria-hidden><path d="M200 0Q150 90 0 110H200Z" fill="#0b6b5d" opacity=".7" /><path d="M200 60Q160 100 90 110H200Z" fill="#0f8a6c" /></svg>
          <div className="relative"><p className="flex items-center gap-2 text-sm font-semibold text-white/85"><Wallet size={18} className="text-mint" aria-hidden />{t('dash.cash')}</p>
            <p className="text-4xl font-bold mt-3"><Money v={cash} d={0} /></p>
            <p className="text-[13px] text-white/80 mt-2">{t('dash.asof', { date: data.business.balanceDate })}</p>
            <span className="inline-block mt-2 text-[13px] font-semibold bg-white/12 rounded-full px-3 py-0.5">{t('cash.confirmed')}</span></div>
        </div>
        <Stat icon={ArrowDownToLine} label={t('dash.in')} value={s.in30} note={t('dash.in.d')} />
        <Stat icon={ArrowUpFromLine} label={t('dash.out')} value={s.out30} note={t('dash.out.d')} />
        <Stat icon={Wallet} label={t('dash.after')} value={cash - s.out30} note={t('dash.after.d')} />
        <Stat icon={ShieldCheck} label={t('limit')} value={data.business.safety} note={t('limit.d')} />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 mb-5 -mx-4 px-4 lg:mx-0 lg:px-0 lg:flex-wrap" aria-label={t('dash.actions')} role="group">
        {actions.map(([Icon, k, fn], i) => <button key={k} type="button" onClick={fn} className={`btn ${i ? 'btn-line' : 'btn-main'}`}><Icon size={17} aria-hidden />{t(k)}</button>)}
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <section className="panel p-4 sm:p-6">
            <Head title={t('dash.forecast')}><button type="button" className="btn btn-plain !px-3" onClick={() => setTable(!table)}>{t(table ? 'chart.graph' : 'chart.table')}</button></Head>
            {table ? <MonthTable results={[r]} names={['']} /> : <CashChart series={[{ name: { en: '', ar: '' }, result: r, tone: 'a' }]} height={320} />}
          </section>
          <section className="panel p-4 sm:p-6"><Head title={t('dash.months')} /><MonthColumns result={r} /></section>
          {data.scenarios.length > 0 && <section className="panel p-4 sm:p-6"><Head title={t('dash.try')} /><div className="grid sm:grid-cols-2 gap-x-8">
            {data.scenarios.slice(0, 4).map((x) => { const f = forecast(data, [x.decision]); return (
              <button key={x.id} type="button" className="w-full flex items-center gap-3 py-2.5 border-b border-line text-start" onClick={() => { app.openScenario(x); app.setExtras([]); go('simulator'); }}>
                <span className={`grid place-items-center size-9 shrink-0 rounded-xl ${riskClass(f.risk)}`}><RiskIcon risk={f.risk} size={18} /></span>
                <span className="flex-1 min-w-0"><span className="block font-semibold"><Say v={x.name} /></span><span className="text-[13px] text-muted">{t(`risk.${f.risk}`)}</span></span><ChevronRight size={18} className="text-muted rtl:-scale-x-100" aria-hidden />
              </button>); })}
          </div></section>}
        </div>
        <div className="space-y-5 min-w-0">
          <section className="panel p-4 sm:p-6"><Head title={t('dash.alerts')} />
            {alerts.length ? <ul>{(all ? alerts : alerts.slice(0, 4)).map((a) => <AlertItem key={a.id} a={a} />)}</ul> : <p className="text-muted">{t('dash.noalerts')}</p>}
            {alerts.length > 4 && <button type="button" className="btn btn-plain w-full mt-1" onClick={() => setAll(!all)}>{all ? t('dash.showless') : t('dash.showall', { n: alerts.length })}</button>}
          </section>
          <section className="panel p-4 sm:p-6"><Head title={t('dash.upcoming')}><a className="font-bold text-link text-sm" href={href('calendar')}>{t('dash.viewall')}</a></Head>
            {upcoming.length ? <ul>{upcoming.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5 border-t border-line first:border-0">
                <span className={`grid place-items-center size-9 rounded-xl ${c.dir === 'in' ? 'bg-info-bg text-link' : 'bg-sunken text-muted'}`}>{c.dir === 'in' ? <ArrowDownToLine size={17} aria-label={t('dir.in')} /> : <ArrowUpFromLine size={17} aria-label={t('dir.out')} />}</span>
                <span className="flex-1 min-w-0"><span className="block font-semibold truncate"><Say v={c.party} /></span><span className="text-[13px] text-muted">{t('rpt.date', { date: c.due })}</span></span>
                <b><Money v={c.amount} /></b>
              </li>))}</ul> : <p className="text-muted">{t('dash.nocheques')}</p>}
          </section>
        </div>
      </div>
    </>
  );
}

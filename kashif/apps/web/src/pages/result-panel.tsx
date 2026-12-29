import { altName, findAlternatives, forecast, formatDate, monthKey, type Alternative, type Decision, type Key, type Text } from '@kashif/core';
import { ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CashChart } from '../charts/cash-chart';
import { MonthTable } from '../charts/months';
import { useApp } from '../lib/store';
import { Chip, Money, RiskIcon, Say, riskClass } from '../ui/basics';

/** Everything the owner sees after trying a decision: the answer, the line, safer ways, and why. */
export function ResultPanel({ decision, others, name, onCompare }: { decision: Decision; others: Decision[]; name: Text; onCompare: (a: Alternative) => void }) {
  const { t, lang, data } = useApp();
  const [table, setTable] = useState(false);
  const { base, after, alts } = useMemo(() => ({ base: forecast(data), after: forecast(data, [decision, ...others]), alts: findAlternatives(data, decision, others) }), [data, decision, others.length, JSON.stringify(others)]); // eslint-disable-line
  const point = after.firstBreach && after.risk === 'danger' ? after.firstBreach : after.lowest;
  const event = decision.kind === 'delay' || decision.kind === 'bounce';
  const answer = t(after.risk === 'safe' && event ? 'sim.safe.event' : `sim.${after.risk}`, { date: point.date, amount: point.balance, short: after.firstBreach?.short ?? 0 });
  const breachMonth = after.firstBreach && after.months.find((m) => m.key === monthKey(after.firstBreach!.date));
  return (
    <div className="space-y-5">
      <div aria-live="polite" className={`rounded-3xl p-5 sm:p-6 flex items-start gap-3.5 ${riskClass(after.risk)}`}><RiskIcon risk={after.risk} size={30} />
        <div className="text-ink"><p className="text-xl sm:text-2xl font-bold leading-snug">{answer}</p>
          {breachMonth && breachMonth.close >= after.safety && <p className="mt-2">{t('sim.monthend', { amount: breachMonth.close })}</p>}
          {base.firstBreach && <p className="mt-2 font-semibold">{t('sim.basebad')}</p>}</div></div>

      <section className="panel p-4 sm:p-6">
        <div className="flex justify-between items-center mb-2"><Chip tone="info">{t('cash.simulated')}</Chip><button type="button" className="btn btn-plain !px-3" onClick={() => setTable(!table)}>{t(table ? 'chart.graph' : 'chart.table')}</button></div>
        {table ? <MonthTable results={[base, after]} names={[t('sim.before'), t('sim.after')]} />
          : <CashChart height={320} series={[{ name: { en: 'Your records', ar: 'سجلاتك' }, result: base, tone: 'base' }, { name, result: after, tone: 'a' }]} />}
      </section>

      {after.firstBreach && <section id="alternatives" className="panel p-5 sm:p-6 scroll-mt-28"><h2 className="font-bold text-lg flex items-center gap-2"><ShieldCheck className="text-teal" size={22} aria-hidden />{t('alt.title')}</h2>
        <p className="text-muted mb-2">{t(alts.some((a) => a.solves) ? 'alt.sub' : 'alt.none')}</p>
        <ul>{alts.map((a) => (
          <li key={a.kind} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5 border-t border-line first:border-0">
            <div className="flex-1 min-w-60"><p className="font-bold"><Say v={altName(a)} /></p><p className="text-sm text-muted">{t('alt.low', { amount: a.result.lowest.balance, date: a.result.lowest.date })}</p></div>
            <Chip tone={a.solves ? 'good' : 'warn'}>{t((a.solves ? 'alt.solves' : 'alt.helps') as Key)}</Chip>
            <button type="button" className="btn btn-line" onClick={() => onCompare(a)}>{t('alt.compare')}</button>
          </li>))}</ul></section>}

      {after.firstBreach && <section className="panel p-5 sm:p-6"><h2 className="font-bold text-lg">{t('sim.why')}</h2><p className="text-muted mb-2">{t('sim.why.d', { date: after.firstBreach.date })}</p>
        <ul>{after.firstBreach.causes.map((c, i) => <li key={i} className="flex justify-between gap-4 py-2.5 border-t border-line first:border-0"><span><b><Say v={c.label} /></b><span className="text-muted text-sm block">{formatDate(c.date, lang)}</span></span><b><Money v={c.amount} /></b></li>)}</ul></section>}
    </div>
  );
}

import { altName, compareResults, findAlternatives, forecast, formatDate, formatMonth, obligation, validateDecision, type Key } from '@kashif/core';
import { ArrowLeftRight, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { CashChart } from '../charts/cash-chart';
import { resolvePick, useApp, type Pick } from '../lib/store';
import { Empty, Money, PageHead, RiskBadge, Say } from '../ui/basics';

const keyOf = (p: Pick) => (p.type === 'scenario' ? `s:${p.id}` : p.type === 'custom' ? 'custom' : p.type);

export function ComparePage() {
  const app = useApp();
  const { t, lang, data, draft, picks, setPicks } = app;
  const read = (p: Pick) => { const x = resolvePick(p, app); return x && x.decisions.every((d) => !Object.keys(validateDecision(d, data)).length) ? x : null; };
  const A = read(picks.a) ?? read({ type: 'none' })!;
  const B = read(picks.b) ?? read({ type: 'none' })!;
  const a = forecast(data, A.decisions);
  const b = forecast(data, B.decisions);
  const same = JSON.stringify(A.decisions) === JSON.stringify(B.decisions);
  const c = compareResults(a, b);
  const win = c.winner === 'a' ? A : B;
  const [wr, lr] = c.winner === 'a' ? [a, b] : [b, a];
  const oa = obligation(data, A.decisions);
  const ob = obligation(data, B.decisions);

  // Offer checked alternatives to option A directly in the list for option B.
  const suggestions = A.decisions[0] ? findAlternatives(data, A.decisions[0], A.decisions.slice(1)).filter((x) => x.solves) : [];
  const select = (side: 'a' | 'b') => {
    const p = picks[side];
    const onPick = (v: string) => {
      const next: Pick = v.startsWith('s:') ? { type: 'scenario', id: v.slice(2) } : v.startsWith('g:') ? (() => { const s = suggestions[Number(v.slice(2))]!; return { type: 'custom' as const, name: altName(s), decisions: s.decisions }; })() : v === 'custom' ? p : { type: v as 'none' | 'draft' };
      setPicks({ ...picks, [side]: next });
    };
    return (
      <div className="flex-1 min-w-0">
        <label className="block text-sm font-bold mb-1.5" htmlFor={`pick-${side}`}><i className="inline-block size-3 rounded-full me-2" style={{ background: `var(--series-${side})` }} />{t(`cmp.${side}`)}</label>
        <select id={`pick-${side}`} className="input font-semibold" value={read(p) ? keyOf(p) : 'none'} onChange={(e) => onPick(e.target.value)}>
          <option value="none">{t('cmp.nothing')}</option>
          {draft?.dirty && <option value="draft">{t('cmp.current')}: {typeof draft.name === 'string' ? draft.name : draft.name[lang]}</option>}
          {data.scenarios.map((s) => <option key={s.id} value={`s:${s.id}`}>{typeof s.name === 'string' ? s.name : s.name[lang]}</option>)}
          {p.type === 'custom' && <option value="custom">{typeof p.name === 'string' ? p.name : p.name[lang]}</option>}
          {side === 'b' && suggestions.map((s, i) => <option key={i} value={`g:${i}`}>{t('cmp.alt', { name: altName(s) })}</option>)}
        </select>
      </div>
    );
  };
  const row = (label: ReactNode, x: ReactNode, y: ReactNode, d?: number) => (
    <tr><th scope="row" className="td ps-5 text-start font-semibold text-muted">{label}</th><td className={`td font-bold ${c.winner === 'a' && !same ? 'bg-good-bg' : ''}`}>{x}</td><td className={`td font-bold ${c.winner === 'b' && !same ? 'bg-good-bg' : ''}`}>{y}</td>
      <td className="td pe-5">{d === undefined ? null : <span className={d < 0 ? 'text-bad' : d > 0 ? 'text-good' : ''}><Money v={d} d={0} sign /></span>}</td></tr>
  );
  const pay = (o: typeof oa) => <><Money v={o.ongoing ? o.inWindow : o.total} d={0} />{o.ongoing ? <span className="block text-[13px] font-normal text-muted">{t('cmp.obl.ongoing')}</span> : o.later > 0 && <span className="block text-[13px] font-normal text-muted">{t('cmp.obl.later', { amount: o.later })}</span>}</>;
  return (
    <>
      <PageHead title={t('nav.compare')} sub={t('cmp.sub')} />
      <div className="panel p-4 sm:p-6 flex flex-col md:flex-row md:items-end gap-4 mb-5">{select('a')}
        <button type="button" className="btn btn-line !px-3.5 self-center md:self-end" aria-label={t('cmp.swap')} title={t('cmp.swap')} onClick={() => setPicks({ a: picks.b, b: picks.a })}><ArrowLeftRight size={18} className="rotate-90 md:rotate-0" /></button>{select('b')}</div>
      {same ? <div className="panel"><Empty text={t('cmp.same')} /></div> : (
        <div className="space-y-5">
          <div className="rounded-3xl bg-navy text-white p-5 sm:p-7 flex items-start gap-4"><ShieldCheck size={34} className="text-mint shrink-0" aria-hidden />
            <div aria-live="polite"><p className="text-xl sm:text-2xl font-bold leading-snug">{c.winner === 'tie' ? t('cmp.tie') : t('cmp.safer', { name: win.name })}</p>
              <p className="text-white/85 mt-1">{t(`cmp.why.${c.reason}` as Key, { x: wr.daysBelow, y: lr.daysBelow, lowx: wr.lowest.balance, lowy: lr.lowest.balance })}</p>
              {wr.firstBreach && <p className="mt-1.5 font-semibold text-[#ffc9c0]">{t('cmp.warn')}</p>}</div></div>
          <section className="panel p-4 sm:p-6"><h2 className="font-bold text-lg mb-3">{t('cmp.chart')}</h2>
            <CashChart height={340} series={[{ name: A.name, result: a, tone: 'a' }, { name: B.name, result: b, tone: 'b' }]} /></section>
          <section className="panel overflow-x-auto"><table className="w-full min-w-[620px]">
            <thead><tr><th className="th ps-5" /><th className="th !text-ink !whitespace-normal w-[27%]"><Say v={A.name} /></th><th className="th !text-ink !whitespace-normal w-[27%]"><Say v={B.name} /></th><th className="th pe-5">{t('cmp.bminusa')}</th></tr></thead>
            <tbody>
              {row(t('sim.risk'), <RiskBadge risk={a.risk} />, <RiskBadge risk={b.risk} />)}
              {row(t('m.lowest'), <Money v={a.lowest.balance} d={0} />, <Money v={b.lowest.balance} d={0} />, b.lowest.balance - a.lowest.balance)}
              {row(t('chart.lowest'), formatDate(a.lowest.date, lang), formatDate(b.lowest.date, lang))}
              {row(t('m.below'), a.daysBelow, b.daysBelow)}
              {row(t('cmp.obl'), pay(oa), pay(ob))}
              {row(t('m.end'), <Money v={a.endBalance} d={0} />, <Money v={b.endBalance} d={0} />, b.endBalance - a.endBalance)}
            </tbody>
            <tbody><tr><th colSpan={4} className="td ps-5 text-start !pt-7 font-bold">{t('cmp.monthly')}</th></tr>
              {a.months.map((m, i) => { const n = b.months[i]!; return row(formatMonth(m.key, lang), <Money v={m.close} d={0} />, <Money v={n.close} d={0} />, n.close - m.close); }).map((el, i) => ({ ...el, key: String(i) }))}</tbody>
          </table></section>
        </div>
      )}
    </>
  );
}

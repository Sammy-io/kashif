import { altName, chequeView, findAlternatives, forecast, formatDate, formatMoney, formatMonth, formatNumber, riskOf, say, t as translate, type ChequeView, type Dir, type ISODate, type KashifData, type Key, type Lang, type Vars } from '@kashif/core';
import type { ReactNode } from 'react';
import { CashChart } from '../charts/cash-chart';
import { LogoArt } from '../ui/logo';

export type Section = 'forecast' | 'summary' | 'cheques' | 'scenario' | 'risk';
export const SECTIONS: Section[] = ['forecast', 'summary', 'cheques', 'scenario', 'risk'];
/** A4 at 96 dpi. */
export const PAGE = { width: 794, height: 1123 };

const RISK_TEXT = { safe: 'text-good', watch: 'text-warn', danger: 'text-bad', critical: 'text-bad' };

export function ReportPages({ data, lang, sections, today, made }: { data: KashifData; lang: Lang; sections: Section[]; today: ISODate; made: ISODate }) {
  const t = (k: Key, v?: Vars) => translate(lang, k, v);
  const m = (v: number, d: 0 | 3 | 'auto' = 0) => formatMoney(v, lang, d);
  const n = (v: number) => <span className="num">{formatNumber(v, 0)}</span>;
  const r = forecast(data);
  const has = (s: Section) => sections.includes(s);
  const H = ({ children }: { children: ReactNode }) => <h2 className="text-[17px] font-bold mb-2">{children}</h2>;
  const th = 'text-start text-[11.5px] font-semibold text-muted pb-1.5 pe-2 border-b border-ink/40';
  const td = 'text-[12.5px] py-[5px] pe-2 border-b border-line';

  const totals = (dir: Dir) => {
    const by = new Map<string, number>();
    for (const p of r.payments) if (p.dir === dir) {
      const cat = p.source === 'cheque' ? 'cheques' : data.txns.find((x) => x.id === p.refId)?.category ?? 'other_out';
      by.set(cat, (by.get(cat) ?? 0) + p.amount);
    }
    return [...by].sort((a, b) => b[1] - a[1]);
  };
  const inTotal = r.months.reduce((s, x) => s + x.in, 0);
  const outTotal = r.months.reduce((s, x) => s + x.out, 0);
  const catName = (c: string) => (c === 'cheques' ? t('nav.cheques') : t(`cat.${c}` as Key));
  const chequeIn = r.payments.filter((p) => p.dir === 'in' && p.source === 'cheque').reduce((s, p) => s + p.amount, 0);

  const forecastBlock = has('forecast') && (
    <div key="f"><H>{t('rpt.s.forecast')}</H>
      <p className={`text-[14px] font-semibold mb-2 ${RISK_TEXT[r.risk]}`}>{t(r.firstBreach ? 'dash.bad' : r.risk === 'watch' ? 'dash.watch' : 'dash.safe', { date: (r.firstBreach ?? r.lowest).date, amount: (r.firstBreach ?? r.lowest).balance, short: r.firstBreach?.short ?? 0 })}</p>
      <CashChart still lang={lang} width={PAGE.width - 96} height={230} series={[{ name: '', result: r, tone: 'a' }]} />
      <table className="w-full mt-3"><thead><tr>{(['m.month', 'm.open', 'm.in', 'm.out', 'm.close', 'm.lowest', 'm.status'] as Key[]).map((k) => <th key={k} className={th}>{t(k)}</th>)}</tr></thead>
        <tbody>{r.months.map((x) => { const k = riskOf(x.low, r.safety); return <tr key={x.key}><td className={`${td} font-semibold`}>{formatMonth(x.key, lang)}</td><td className={td}>{n(x.open)}</td><td className={td}>{n(x.in)}</td><td className={td}>{n(x.out)}</td><td className={`${td} font-semibold`}>{n(x.close)}</td><td className={td}>{n(x.low)}</td><td className={`${td} font-semibold ${RISK_TEXT[k]}`}>{t(`risk.${k}`)}</td></tr>; })}</tbody></table></div>
  );
  const summaryBlock = has('summary') && (
    <div key="s"><H>{t('rpt.s.summary')}</H><div className="grid grid-cols-2 gap-8">{(['in', 'out'] as Dir[]).map((dir) => (
      <table key={dir} className="w-full h-fit"><thead><tr><th className={th}>{t(`dir.${dir}`)}</th><th className={th}>{t('rpt.share6')}</th></tr></thead>
        <tbody>{totals(dir).map(([c, v]) => <tr key={c}><td className={td}>{catName(c)}</td><td className={td}>{m(v)}</td></tr>)}<tr><td className="text-[12.5px] py-1.5 font-bold">{t('m.total')}</td><td className="text-[12.5px] py-1.5 font-bold">{m(dir === 'in' ? inTotal : outTotal)}</td></tr></tbody></table>))}</div></div>
  );
  const views: ChequeView[] = ['soon', 'pending', 'overdue', 'cleared', 'bounced', 'cancelled'];
  const nextCheques = data.cheques.filter((c) => ['soon', 'pending'].includes(chequeView(c, today))).sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 8);
  const chequeBlock = has('cheques') && (
    <div key="c"><H>{t('rpt.s.cheques')}</H>{!data.cheques.length ? <p className="text-[13px]">{t('rpt.nonecheques')}</p> : <>
      <div className="grid grid-cols-2 gap-8">{(['in', 'out'] as Dir[]).map((dir) => (
        <table key={dir} className="w-full h-fit"><thead><tr><th className={th}>{t(dir === 'in' ? 'ch.in' : 'ch.out')}</th><th className={th}>{t('rpt.count')}</th><th className={th}>{t('m.total')}</th></tr></thead>
          <tbody>{views.map((v) => { const l = data.cheques.filter((c) => c.dir === dir && chequeView(c, today) === v); return l.length ? <tr key={v}><td className={td}>{t(`st.${v}`)}</td><td className={`${td} num`}>{l.length}</td><td className={td}>{m(l.reduce((s, c) => s + c.amount, 0))}</td></tr> : null; })}</tbody></table>))}</div>
      <p className="text-[13px] font-semibold mt-4 mb-1">{t('dash.upcoming')}</p>
      <table className="w-full"><thead><tr>{(['ch.due', 'ch.number', 'f.type', 'f.name', 'f.amount'] as Key[]).map((k) => <th key={k} className={th}>{t(k)}</th>)}</tr></thead>
        <tbody>{nextCheques.map((c) => <tr key={c.id}><td className={td}>{formatDate(c.due, lang, 'full')}</td><td className={`${td} num`}>{c.number}</td><td className={td}>{t(`dir.${c.dir}`)}</td><td className={td}>{say(c.party, lang)}</td><td className={td}>{m(c.amount, 3)}</td></tr>)}</tbody></table></>}</div>
  );
  const scenarioBlock = has('scenario') && data.scenarios.length > 0 && (
    <div key="d"><H>{t('rpt.s.scenario')}</H><table className="w-full"><thead><tr>{(['f.name', 'chart.lowest', 'm.lowest', 'm.below', 'sim.risk', 'alt.title'] as Key[]).map((k) => <th key={k} className={th}>{t(k)}</th>)}</tr></thead>
      <tbody>{data.scenarios.slice(0, 10).map((s) => { const f = forecast(data, [s.decision]); const alt = findAlternatives(data, s.decision).find((a) => a.solves); return (
        <tr key={s.id}><td className={`${td} font-semibold`}>{say(s.name, lang)}</td><td className={`${td} whitespace-nowrap`}>{formatDate(f.lowest.date, lang)}</td><td className={`${td} whitespace-nowrap`}>{m(f.lowest.balance)}</td><td className={`${td} num`}>{f.daysBelow}</td><td className={`${td} font-semibold ${RISK_TEXT[f.risk]}`}>{t(`risk.${f.risk}`)}</td><td className={td}>{alt ? say(altName(alt), lang) : ''}</td></tr>); })}</tbody></table></div>
  );
  const facts: [Key, ReactNode][] = [
    ['sim.risk', <span className={RISK_TEXT[r.risk]}>{t(`risk.${r.risk}`)}</span>], ['m.lowest', `${m(r.lowest.balance)} (${formatDate(r.lowest.date, lang)})`],
    ['m.below', r.daysBelow], ['m.end', m(r.endBalance)],
    ['rpt.cover', outTotal > 0 ? ((data.business.balance / outTotal) * 6).toFixed(1) : ''], ['rpt.chequeshare', inTotal > 0 ? `${Math.round((chequeIn / inTotal) * 100)}%` : ''],
  ];
  const riskBlock = has('risk') && (
    <div key="r"><H>{t('rpt.s.risk')}</H><table className="w-full"><tbody>{facts.map(([k, v]) => <tr key={k}><td className={td}>{t(k)}</td><td className={`${td} font-semibold`}>{v}</td></tr>)}</tbody></table>
      <p className="text-[12px] text-muted mt-3">{t('rpt.assume', { rate: data.assumptions.sscRate })}</p></div>
  );
  const pages = [[forecastBlock], [summaryBlock, chequeBlock], [scenarioBlock, riskBlock]].map((p) => p.filter(Boolean)).filter((p) => p.length);
  const biz = data.business;
  return (
    <>{pages.map((blocks, i) => (
      <article key={i} className="rpt-page relative bg-white text-ink px-12 pt-10 pb-24 overflow-hidden" data-theme="light" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang} style={PAGE}>
        <header className="flex justify-between items-start gap-6 pb-4 mb-6 border-b-2 border-[#014331]">
          <div><p className="text-[21px] font-bold leading-tight">{t('rpt.title')}</p><p className="text-[14px] font-semibold mt-1">{say(biz.name, lang)}</p>
            <p className="text-[12.5px] text-muted">{t('rpt.period', { from: r.start, to: r.end })}</p><p className="text-[12.5px] text-muted">{t('rpt.made', { date: made })}</p></div>
          <LogoArt height={50} onDark={false} label={t('brand')} /></header>
        {i === 0 && <dl className="grid grid-cols-3 gap-4 mb-6 rounded-2xl bg-info-bg p-4">{([['rpt.start', m(biz.balance)], ['limit', m(biz.safety)], ['m.end', m(r.endBalance)]] as [Key, string][]).map(([k, v]) => <div key={k}><dt className="text-[12px] text-muted">{t(k)}</dt><dd className="text-[18px] font-bold">{v}</dd></div>)}</dl>}
        <div className="space-y-7">{blocks}</div>
        <footer className="absolute bottom-7 inset-x-12 border-t border-line pt-2.5 text-[10.5px] text-muted flex gap-6 justify-between"><p>{biz.isDemo && <b>{t('demo.badge')}. </b>}{t('disclaimer')}</p><p className="whitespace-nowrap">{t('rpt.page', { n: i + 1, m: pages.length })}</p></footer>
      </article>))}</>
  );
}

import { altName, chartGeometry, chequeView, findAlternatives, forecast, formatDate, formatMoney, formatMonth, formatNumber, LOGO, LOGO_COLORS, monthKey, riskOf, say, t as translate, todayISO, type Dir, type KashifData, type Key, type Lang, type Vars } from '@kashif/core';
import { palette } from './theme';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The report as a web page. The phone's own print engine turns it into a PDF, which keeps Arabic correct. */
export function reportHtml(data: KashifData, lang: Lang, now: string): string {
  const t = (k: Key, v?: Vars) => esc(translate(lang, k, v));
  const s = (v: Parameters<typeof say>[0]) => esc(say(v, lang));
  const m = (v: number, d: 0 | 3 = 0) => esc(formatMoney(v, lang, d));
  const rtl = lang === 'ar';
  const c = palette.light;
  const r = forecast(data);
  const W = 700;
  const H = 230;
  const g = chartGeometry([r.days], r.safety, { width: W, height: H, top: 12, bottom: 24, start: 52, end: 10 }, rtl);
  const axis = g.ticks.map((v) => `<line x1="${rtl ? 10 : 52}" x2="${rtl ? W - 52 : W - 10}" y1="${g.y(v)}" y2="${g.y(v)}" stroke="${c.line}"/><text x="${rtl ? W - 46 : 46}" y="${g.y(v) + 4}" text-anchor="${rtl ? 'start' : 'end'}" font-size="11" fill="${c.muted}">${formatNumber(v, 0)}</text>`).join('');
  const months = g.monthStarts.map((i, n) => { const next = g.monthStarts[n + 1] ?? r.days.length - 1; return next - i < 9 ? '' : `<text x="${(g.x(i) + g.x(next)) / 2}" y="${H - 6}" text-anchor="middle" font-size="11" fill="${c.muted}">${esc(formatMonth(monthKey(r.days[i]!.date), lang, true))}</text>`; }).join('');
  const chart = `<svg viewBox="0 0 ${W} ${H}" width="100%" direction="ltr">${axis}${months}<line x1="10" x2="${W - 10}" y1="${g.y(r.safety)}" y2="${g.y(r.safety)}" stroke="${c.bad}" stroke-dasharray="4 4"/><path d="${g.path(r.days)}" fill="none" stroke="${c.a}" stroke-width="2.5"/></svg>`;
  const k = LOGO_COLORS.onLight;
  const logo = `<svg viewBox="${LOGO.viewBox}" height="46"><g fill="none" stroke="${k.ink}"><circle cx="${LOGO.ring.cx}" cy="${LOGO.ring.cy}" r="${LOGO.ring.r}" stroke-width="${LOGO.ring.width}"/><path d="${LOGO.neck.d}" stroke-width="${LOGO.neck.width}"/><path d="${LOGO.grip.d}" stroke-width="${LOGO.grip.width}" stroke-linecap="round"/></g><path d="${LOGO.bars}" fill="${k.green}"/><path d="${LOGO.word}" fill="${k.ink}" fill-rule="evenodd"/><path d="${LOGO.sweep}" fill="${k.green}"/></svg>`;
  const table = (head: string[], rows: string[][]) => `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((x) => `<tr>${x.map((y) => `<td>${y}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const chequeRows = (dir: Dir) => data.cheques.filter((x) => x.dir === dir && ['pending', 'soon', 'overdue'].includes(chequeView(x, now))).sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 10).map((x) => [esc(formatDate(x.due, lang, 'full')), esc(x.number), s(x.party), m(x.amount, 3)]);
  const p = r.firstBreach ?? r.lowest;
  const inTotal = r.months.reduce((x, y) => x + y.in, 0);
  const outTotal = r.months.reduce((x, y) => x + y.out, 0);
  return `<!doctype html><html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><style>
@page{size:A4;margin:14mm 13mm}*{box-sizing:border-box}body{margin:0;color:${c.ink};font:13px/1.55 -apple-system,"SF Arabic","Noto Naskh Arabic","Noto Sans Arabic",Roboto,Arial,sans-serif}
header{display:flex;justify-content:space-between;border-bottom:2px solid ${c.primary};padding-bottom:10px;margin-bottom:14px}h1{font-size:21px;margin:0}h2{font-size:16px;margin:20px 0 6px}p{margin:2px 0}.m{color:${c.muted}}
.k{display:flex;gap:26px;background:${c.infoBg};border-radius:12px;padding:12px 16px}.k b{display:block;font-size:18px}table{width:100%;border-collapse:collapse}th{text-align:start;font-size:11.5px;color:${c.muted};border-bottom:1px solid ${c.ink}}td,th{padding:4px 6px 4px 0}[dir=rtl] td,[dir=rtl] th{padding:4px 0 4px 6px}td{border-bottom:1px solid ${c.line};font-variant-numeric:tabular-nums}tr,svg{break-inside:avoid}footer{margin-top:22px;border-top:1px solid ${c.line};padding-top:8px;font-size:10.5px;color:${c.muted}}</style></head><body>
<header><div><h1>${t('rpt.title')}</h1><p><b>${s(data.business.name)}</b></p><p class="m">${t('rpt.period', { from: r.start, to: r.end })}</p><p class="m">${t('rpt.made', { date: todayISO() })}</p></div>${logo}</header>
<div class="k"><div>${t('rpt.start')}<b>${m(data.business.balance)}</b></div><div>${t('limit')}<b>${m(r.safety)}</b></div><div>${t('m.end')}<b>${m(r.endBalance)}</b></div></div>
<h2>${t('rpt.s.forecast')}</h2><p style="font-weight:600;color:${r.firstBreach ? c.bad : r.risk === 'watch' ? c.warn : c.good}">${t(r.firstBreach ? 'dash.bad' : r.risk === 'watch' ? 'dash.watch' : 'dash.safe', { date: p.date, amount: p.balance, short: r.firstBreach?.short ?? 0 })}</p>${chart}
${table([t('m.month'), t('m.open'), t('m.in'), t('m.out'), t('m.close'), t('m.lowest'), t('m.status')], [...r.months.map((x) => [esc(formatMonth(x.key, lang)), formatNumber(x.open, 0), formatNumber(x.in, 0), formatNumber(x.out, 0), `<b>${formatNumber(x.close, 0)}</b>`, formatNumber(x.low, 0), t(`risk.${riskOf(x.low, r.safety)}`)]), [`<b>${t('m.total')}</b>`, '', `<b>${formatNumber(inTotal, 0)}</b>`, `<b>${formatNumber(outTotal, 0)}</b>`, '', '', '']])}
${(['in', 'out'] as Dir[]).map((d) => { const rows = chequeRows(d); return rows.length ? `<h2>${t(d === 'in' ? 'ch.in' : 'ch.out')}</h2>${table([t('ch.due'), t('ch.number'), t('f.name'), t('f.amount')], rows)}` : ''; }).join('')}
${data.scenarios.length ? `<h2>${t('rpt.s.scenario')}</h2>${table([t('f.name'), t('chart.lowest'), t('m.lowest'), t('m.below'), t('sim.risk'), t('alt.title')], data.scenarios.slice(0, 10).map((x) => { const f = forecast(data, [x.decision]); const a = findAlternatives(data, x.decision).find((y) => y.solves); return [`<b>${s(x.name)}</b>`, esc(formatDate(f.lowest.date, lang)), m(f.lowest.balance), String(f.daysBelow), t(`risk.${f.risk}`), a ? s(altName(a)) : '']; }))}` : ''}
<p class="m" style="margin-top:12px">${t('rpt.assume', { rate: data.assumptions.sscRate })}</p><footer>${data.business.isDemo ? `<b>${t('demo.badge')}.</b> ` : ''}${t('disclaimer')}</footer></body></html>`;
}

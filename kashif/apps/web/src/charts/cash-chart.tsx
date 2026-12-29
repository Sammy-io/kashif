import { chartGeometry, formatDate, formatMoney, formatMonth, formatNumber, monthKey, say, t as translate, type ForecastResult, type Lang, type Text } from '@kashif/core';
import { useEffect, useId, useRef, useState } from 'react';
import { useApp } from '../lib/store';

export interface Series { name: Text; result: ForecastResult; tone: 'base' | 'a' | 'b' }
const COLOR = { base: 'var(--series-base)', a: 'var(--series-a)', b: 'var(--series-b)' };
const DASH = { base: undefined, a: undefined, b: '7 4' };

/** Daily cash against the safety limit. The part of the main line below the limit turns red. */
export function CashChart({ series, height = 300, lang: forced, width: fixed, still }: { series: Series[]; height?: number; lang?: Lang; width?: number; still?: boolean }) {
  const app = useApp();
  const lang = forced ?? app.lang;
  const rtl = lang === 'ar';
  const id = useId().replace(/[^\w]/g, '');
  const box = useRef<HTMLDivElement>(null);
  const [auto, setWidth] = useState(720);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    if (fixed || !box.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e!.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [fixed]);

  const width = fixed ?? auto;
  const main = series[series.length - 1]!;
  const r = main.result;
  const narrow = width < 520;
  /** The options being judged get their lowest day marked; the owner's records in the background do not. */
  const labels = series.filter((s) => s.tone !== 'base');
  const g = chartGeometry(series.map((s) => s.result.days), r.safety, { width, height, top: labels.length > 1 ? 60 : 36, bottom: 28, start: 52, end: 14 }, rtl);
  const yLimit = g.y(r.safety);
  const lowIdx = r.days.findIndex((d) => d.date === r.lowest.date);
  const below = r.lowest.balance < r.safety;
  const day = at === null ? null : r.days[at]!;
  const moves = day ? r.payments.filter((p) => p.date === day.date).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 3) : [];
  const dir = rtl ? -1 : 1;

  return (
    <div>
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] mb-1" dir={rtl ? 'rtl' : 'ltr'}>
          {series.map((s, i) => (
            <li key={i} className="inline-flex items-center gap-2">
              <svg width="22" height="6" aria-hidden><path d="M1 3H21" stroke={COLOR[s.tone]} strokeWidth="3" strokeDasharray={DASH[s.tone]} /></svg>{say(s.name, lang)}
            </li>
          ))}
        </ul>
      )}
      <div ref={box} className="relative select-none" style={{ height }} dir="ltr">
        <svg width={width} height={height} className="block touch-pan-y rounded-xl" role="img" tabIndex={still ? undefined : 0}
          aria-label={app.t('chart.aria', { from: r.start, to: r.end, date: r.lowest.date, amount: r.lowest.balance, limit: r.safety })}
          onPointerMove={still ? undefined : (e) => setAt(g.indexAt(e.clientX - e.currentTarget.getBoundingClientRect().left))}
          onPointerDown={still ? undefined : (e) => setAt(g.indexAt(e.clientX - e.currentTarget.getBoundingClientRect().left))}
          onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onFocus={still ? undefined : () => setAt(lowIdx)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            const step = (e.key === 'ArrowRight' ? 1 : -1) * dir;
            setAt((v) => Math.max(0, Math.min(r.days.length - 1, (v ?? lowIdx) + step)));
          }}>
          <defs>
            <clipPath id={`${id}u`}><rect x="0" y="0" width={width} height={Math.max(0, yLimit)} /></clipPath>
            <clipPath id={`${id}d`}><rect x="0" y={yLimit} width={width} height={Math.max(0, height - yLimit)} /></clipPath>
          </defs>
          {g.ticks.map((v) => (
            <g key={v}>
              <line x1={rtl ? 14 : 52} x2={rtl ? width - 52 : width - 14} y1={g.y(v)} y2={g.y(v)} stroke="var(--line)" />
              <text x={rtl ? width - 46 : 46} y={g.y(v) + 4} textAnchor={rtl ? 'start' : 'end'} fontSize="12" fill="var(--muted)" className="num">{formatNumber(v, 0)}</text>
            </g>
          ))}
          {g.monthStarts.map((i, n) => {
            const next = g.monthStarts[n + 1] ?? r.days.length - 1;
            if (next - i < 9) return null;
            return <text key={i} x={(g.x(i) + g.x(next)) / 2} y={height - 8} fontSize={rtl && narrow ? 10 : 12} textAnchor="middle" fill="var(--muted)">{formatMonth(monthKey(r.days[i]!.date), lang, true)}</text>;
          })}
          {below && <rect x={rtl ? 14 : 52} width={Math.max(0, width - 66)} y={yLimit} height={Math.max(0, height - 28 - yLimit)} fill="var(--bad-bg)" opacity=".6" />}
          <line x1={rtl ? 14 : 52} x2={rtl ? width - 52 : width - 14} y1={yLimit} y2={yLimit} stroke="var(--bad)" strokeWidth="1.5" strokeDasharray="4 4" />
          <text x={rtl ? 18 : width - 18} y={yLimit + 16} textAnchor={rtl ? 'start' : 'end'} fontSize="12.5" fontWeight="600" fill="var(--bad)" direction={rtl ? 'rtl' : 'ltr'} style={rtl ? { textAnchor: 'end' } : undefined}>
            {`${translate(lang, 'limit')} ${formatMoney(r.safety, lang, 0)}`}
          </text>
          {series.slice(0, -1).map((s, i) => <path key={i} className="line-path" d={g.path(s.result.days)} fill="none" stroke={COLOR[s.tone]} strokeWidth="2" strokeDasharray={DASH[s.tone]} strokeLinejoin="round" clipPath={s.tone === 'base' ? undefined : `url(#${id}u)`} />)}
          {series.slice(0, -1).filter((s) => s.tone !== 'base').map((s, i) => <path key={`d${i}`} className="line-path" d={g.path(s.result.days)} fill="none" stroke="var(--bad)" strokeWidth="2.5" strokeLinejoin="round" clipPath={`url(#${id}d)`} />)}
          <path className="line-path" d={g.path(r.days)} fill="none" stroke={COLOR[main.tone]} strokeWidth="2.5" strokeDasharray={DASH[main.tone]} strokeLinejoin="round" clipPath={`url(#${id}u)`} />
          <path className="line-path" d={g.path(r.days)} fill="none" stroke="var(--bad)" strokeWidth="2.5" strokeLinejoin="round" clipPath={`url(#${id}d)`} />
          {at === null && labels.map((s, i) => {
            const low = s.result.lowest;
            const bad = low.balance < r.safety;
            return <LowMark key={i} x={g.x(s.result.days.findIndex((d) => d.date === low.date))} y={g.y(low.balance)} top={4 + i * 26} width={width} rtl={rtl}
              color={bad ? 'var(--bad)' : COLOR[s.tone]} text={`${formatDate(low.date, lang, 'short')}: ${formatMoney(low.balance, lang, 0)}`} />;
          })}
          {day && at !== null && (
            <g pointerEvents="none">
              <line x1={g.x(at)} x2={g.x(at)} y1={30} y2={height - 28} stroke="var(--muted)" />
              {series.map((s, i) => <circle key={i} cx={g.x(at)} cy={g.y(s.result.days[at]!.balance)} r="5" fill={COLOR[s.tone]} stroke="var(--surface)" strokeWidth="2" />)}
            </g>
          )}
        </svg>
        {day && at !== null && (
          <div dir={rtl ? 'rtl' : 'ltr'} className="absolute top-1 pointer-events-none panel !rounded-2xl px-3.5 py-2.5 text-[13px] w-56 shadow-lg z-10"
            style={{ left: g.x(at) > width / 2 ? Math.max(0, g.x(at) - 236) : Math.min(width - 224, g.x(at) + 12) }}>
            <p className="font-semibold mb-1">{formatDate(day.date, lang, 'full')}</p>
            {series.map((s, i) => (
              <p key={i} className="flex justify-between gap-3"><span className="text-muted truncate">{series.length > 1 ? say(s.name, lang) : app.t('cash.expected')}</span><b className="num whitespace-nowrap">{formatMoney(s.result.days[at]!.balance, lang, 0)}</b></p>
            ))}
            {moves.length > 0 && <div className="border-t border-line mt-1.5 pt-1.5">{moves.map((m, i) => (
              <p key={i} className="flex justify-between gap-3"><span className="truncate">{say(m.label, lang)}</span><span className={`num ${(m.dir === 'in') === (m.amount > 0) ? 'text-good' : 'text-bad'}`}>{(m.dir === 'in') === (m.amount > 0) ? '+' : '-'}{formatNumber(Math.abs(m.amount), 0)}</span></p>
            ))}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

/** The lowest day: a dot on the line, joined to a label above the plot so it never covers the data. */
function LowMark({ x, y, top, width, rtl, text, color }: { x: number; y: number; top: number; width: number; rtl: boolean; text: string; color: string }) {
  const w = Math.max(112, text.replace(/[\u2066\u2069]/g, '').length * 6.9 + 22);
  const left = Math.max(2, Math.min(width - w - 2, x - w / 2));
  return (
    <g>
      <line x1={x} x2={x} y1={top + 22} y2={y} stroke={color} strokeWidth="1" />
      <circle cx={x} cy={y} r="6" fill={color} stroke="var(--surface)" strokeWidth="2.5" />
      <rect x={left} y={top} width={w} height="22" rx="11" fill={color} />
      <text x={left + w / 2} y={top + 15.5} fontSize="12.5" fontWeight="600" textAnchor="middle" direction={rtl ? 'rtl' : 'ltr'} fill="var(--surface)">{text}</text>
    </g>
  );
}

import { useState } from 'react';
import { useT } from './lib.js';

const W = 1000;
const H = 200;

function scaleTop(max) {
  const step = Math.max(1, Math.ceil(max / 4 / 1_000_000)) * 1_000_000;
  return step * 4;
}

// series: [{ name, days:[{date,balance}], tone:'main'|'risk'|'safe'|'dashed' }]
export function Chart({ series, limit, height = 200, mark = true, legend = true }) {
  const t = useT();
  const [hover, setHover] = useState(null);
  const main = series[0].days;
  const all = series.flatMap((s) => s.days.map((d) => d.balance));
  const top = scaleTop(Math.max(...all, limit));
  const bottom = Math.min(0, ...all);
  const x = (i) => (i / (main.length - 1)) * W;
  const y = (v) => H - ((v - bottom) / (top - bottom)) * H;
  const pct = (v) => `${(y(v) / H) * 100}%`;
  const path = (days) => days.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.balance).toFixed(1)}`).join('');
  const low = main.reduce((best, d, i) => (d.balance < main[best].balance ? i : best), 0);
  const ticks = [0, 1, 2, 3, 4].map((i) => (top / 4) * i);
  const months = main.map((d, i) => [d, i]).filter(([d]) => d.date.endsWith('-01'));
  const point = hover ?? (mark ? low : null);
  const pointRisk = point !== null && main[point].balance < limit;

  const move = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    let share = (event.clientX - box.left) / box.width;
    if (document.documentElement.dir === 'rtl') share = 1 - share;
    setHover(Math.max(0, Math.min(main.length - 1, Math.round(share * (main.length - 1)))));
  };

  return (
    <figure className="chart">
      {legend && (
        <figcaption className="chart-legend">
          {series.map((s) => (
            <span key={s.name}><i className={`key is-${s.tone}`} />{s.name} · {t('Lowest', 'أدنى رصيد')} {t.num(Math.min(...s.days.map((d) => d.balance)))}</span>
          ))}
        </figcaption>
      )}
      <div className="chart-body" style={{ height }}>
        <div className="chart-y" aria-hidden="true">
          {ticks.map((v) => <span key={v} style={{ top: pct(v) }}>{t.num(v)}</span>)}
        </div>
        <div className="chart-plot" onPointerMove={move} onPointerLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img"
            aria-label={`${series[0].name}: ${t('lowest balance', 'أدنى رصيد')} ${t.jod(main[low].balance)}, ${t.date(main[low].date)}`}>
            {ticks.map((v) => <line key={v} className="grid" x1="0" x2={W} y1={y(v)} y2={y(v)} />)}
            <path className={`area is-${series[0].tone}`} d={`${path(main)}L${W} ${H}L0 ${H}Z`} />
            <line className="limit" x1="0" x2={W} y1={y(limit)} y2={y(limit)} />
            {[...series].reverse().map((s) => <path key={s.name} className={`line is-${s.tone}`} d={path(s.days)} />)}
          </svg>
          <span className="chart-limit-tag" style={{ top: pct(limit) }}>{t('Safety limit', 'حد الأمان')} {t.num(limit)}</span>
          {point !== null && (
            <>
              <span className={pointRisk ? 'chart-marker is-risk' : 'chart-marker'} style={{ insetInlineStart: `${(x(point) / W) * 100}%`, top: pct(main[point].balance) }} />
              <span className={pointRisk ? 'chart-tip is-risk' : 'chart-tip'}
                style={{ insetInlineStart: `${Math.min(78, Math.max(2, (x(point) / W) * 100 - 6))}%` }}>
                {t.jod(main[point].balance)} · {t.day(main[point].date)}
              </span>
            </>
          )}
        </div>
      </div>
      <div className="chart-x" aria-hidden="true">
        {months.map(([d, i]) => <span key={d.date} style={{ insetInlineStart: `${(x(i) / W) * 100}%` }}>{t.month(d.date)}</span>)}
      </div>
    </figure>
  );
}

export function Bars({ items, signed = false }) {
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 1);
  return (
    <div className={signed ? 'bars is-signed' : 'bars'}>
      {items.map((item) => (
        <div key={item.label}>
          <span className="bar-track">
            <i className={`${item.strong ? 'is-strong' : ''} ${item.value < 0 ? 'is-down' : ''}`}
              style={{ height: `${(Math.abs(item.value) / max) * (signed ? 45 : 85)}%` }}>
              {item.text && <b>{item.text}</b>}
            </i>
          </span>
          <small>{item.label}</small>
        </div>
      ))}
    </div>
  );
}

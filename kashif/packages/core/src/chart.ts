import type { DayPoint, Fils } from './types';

export interface ChartBox { width: number; height: number; top: number; bottom: number; start: number; end: number }
export interface ChartGeometry {
  x: (i: number) => number;
  y: (v: Fils) => number;
  ticks: Fils[];
  path: (days: DayPoint[]) => string;
  /** Turns a horizontal position back into a day number. */
  indexAt: (px: number) => number;
  monthStarts: number[];
}

/** Round axis steps, in whole dinars. */
export function niceTicks(min: Fils, max: Fils, count = 4): Fils[] {
  const span = Math.max(max - min, 1000);
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw)!;
  const out: Fils[] = [];
  for (let v = Math.floor(min / step) * step; v < max + step; v += step) out.push(v);
  return out;
}

/** One geometry for web and mobile. In Arabic, time runs from right to left. */
export function chartGeometry(series: DayPoint[][], safety: Fils, box: ChartBox, rtl: boolean): ChartGeometry {
  const all = series.flat().map((d) => d.balance);
  const ticks = niceTicks(Math.min(0, safety, ...all), Math.max(safety, ...all));
  const lo = ticks[0]!;
  const hi = ticks[ticks.length - 1]!;
  const n = Math.max((series[0]?.length ?? 1) - 1, 1);
  const left = rtl ? box.end : box.start;
  const inner = box.width - box.start - box.end;
  const x = (i: number) => left + (rtl ? 1 - i / n : i / n) * inner;
  const y = (v: Fils) => box.top + (1 - (v - lo) / (hi - lo)) * (box.height - box.top - box.bottom);
  return {
    x, y, ticks,
    path: (days) => days.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.balance).toFixed(1)}`).join(''),
    indexAt: (px) => {
      const f = (px - left) / inner;
      return Math.max(0, Math.min(n, Math.round((rtl ? 1 - f : f) * n)));
    },
    monthStarts: (series[0] ?? []).flatMap((d, i) => (i === 0 || d.date.endsWith('-01') ? [i] : [])),
  };
}
